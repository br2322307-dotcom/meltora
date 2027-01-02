import os
import json
import tempfile
import time
import re
import hmac
import hashlib
import base64
import uuid
import urllib.request
import urllib.error
from datetime import datetime
from functools import wraps
from urllib.parse import parse_qs, quote, urlencode, urlsplit
from flask import Flask, jsonify, request, send_from_directory
from pymongo.errors import PyMongoError

from db import (
    DEFAULT_AI_TRAINING,
    DEFAULT_SECTION_SETTINGS,
    DEFAULT_SITE_CONFIG,
    get_db,
    get_next_order_id,
    ping_mongo,
    safe_init_db,
)

# Static folder points to Vite production build
DIST_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../my-react-app/dist"))


def _resolve_media_dir() -> str:
    """Returns a writable media folder (uses /tmp on read-only serverless hosts like Vercel)."""
    candidates = []
    if os.environ.get("VERCEL") or os.environ.get("VERCEL_ENV"):
        candidates.append(os.path.join(tempfile.gettempdir(), "meltora_generated_media"))
    candidates.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "generated_media")))
    candidates.append(os.path.join(tempfile.gettempdir(), "meltora_generated_media"))
    for path in candidates:
        try:
            os.makedirs(path, exist_ok=True)
            return path
        except OSError:
            continue
    return tempfile.gettempdir()


GENERATED_MEDIA_DIR = _resolve_media_dir()
app = Flask(__name__, static_folder=DIST_DIR, static_url_path="/_flask_static")


class VercelPathMiddleware:
    """Restores original request PATH_INFO when Vercel rewrites to /api/index."""

    def __init__(self, wsgi_app):
        self.wsgi_app = wsgi_app

    def __call__(self, environ, start_response):
        qs = environ.get("QUERY_STRING", "")
        if "__vpath=" in qs:
            params = parse_qs(qs, keep_blank_values=True)
            vpath_list = params.pop("__vpath", None)
            if vpath_list:
                environ["PATH_INFO"] = "/" + vpath_list[-1].lstrip("/")
            environ["QUERY_STRING"] = urlencode(params, doseq=True)
        elif environ.get("PATH_INFO", "") in ("/api/index", "/api/index.py"):
            raw = (
                environ.get("HTTP_X_VERCEL_REWRITE_URL")
                or environ.get("HTTP_X_FORWARDED_URI")
                or environ.get("REQUEST_URI")
                or environ.get("RAW_URI")
                or ""
            )
            if raw:
                parsed = urlsplit(raw)
                if parsed.path and parsed.path not in ("/api/index", "/api/index.py"):
                    environ["PATH_INFO"] = parsed.path
        return self.wsgi_app(environ, start_response)


app.wsgi_app = VercelPathMiddleware(app.wsgi_app)

# Admin Credentials & Token Signing
ADMIN_USERNAME = os.environ.get("MELTORA_ADMIN_USER", "biman")
ADMIN_PASSWORD_HASH = hashlib.sha256(
    os.environ.get("MELTORA_ADMIN_PASS", "12biman345").encode("utf-8")
).hexdigest()
ADMIN_SECRET = os.environ.get("MELTORA_ADMIN_SECRET", "meltora-br-admin-signing-key-2026")
TOKEN_TTL_SECONDS = 60 * 60 * 24  # 24 hours


def create_admin_token(username: str) -> str:
    exp = int(time.time()) + TOKEN_TTL_SECONDS
    payload = f"{username}:{exp}".encode("utf-8")
    sig = hmac.new(ADMIN_SECRET.encode("utf-8"), payload, hashlib.sha256).hexdigest()
    raw = f"{username}:{exp}:{sig}".encode("utf-8")
    return base64.urlsafe_b64encode(raw).decode("ascii")


def verify_admin_token(token: str) -> str | None:
    if not token:
        return None
    try:
        decoded = base64.urlsafe_b64decode(token.encode("ascii")).decode("utf-8")
        username, exp_str, sig = decoded.split(":", 2)
        if int(exp_str) < int(time.time()):
            return None
        payload = f"{username}:{exp_str}".encode("utf-8")
        expected_sig = hmac.new(ADMIN_SECRET.encode("utf-8"), payload, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            return None
        if not hmac.compare_digest(username, ADMIN_USERNAME):
            return None
        return username
    except Exception:
        return None


def get_bearer_token() -> str:
    auth = request.headers.get("Authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return ""


def require_admin(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if request.method == "OPTIONS":
            return jsonify({"status": "ok"})
        user = verify_admin_token(get_bearer_token())
        if not user:
            return jsonify({"success": False, "error": "Unauthorized admin access"}), 401
        return fn(*args, **kwargs)
    return wrapper


def mongo_unavailable(err):
    return jsonify({
        "success": False,
        "status": "disconnected",
        "error": f"MongoDB connection error: {err}. Configure MONGO_URI in backend/.env.",
    }), 503


VALID_ORDER_STATUSES = ("Pending", "Confirmed", "Packed", "Shipped", "Delivered", "Cancelled")


# CORS: Enable cross-origin requests for all endpoints
@app.before_request
def handle_preflight():
    if request.method == "OPTIONS":
        response = app.make_default_options_response()
        response.headers["Access-Control-Allow-Origin"] = "*"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
        return response


@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    return response


def optimize_image_url(url: str) -> str:
    clean = str(url or "").strip()
    if not clean:
        return ""
    if "res.cloudinary.com" in clean and "/image/upload/" in clean:
        prefix, rest = clean.split("/image/upload/", 1)
        if not rest.startswith("f_auto") and not rest.startswith("q_auto"):
            return f"{prefix}/image/upload/f_auto,q_auto/{rest}"
    return clean


def format_product(doc):
    img = optimize_image_url(doc.get("image_url", ""))
    return {
        "id": doc.get("id", ""),
        "category": doc.get("category", "chocolate"),
        "line1": doc.get("line1", ""),
        "line2": doc.get("line2", ""),
        "full_name": doc.get("full_name", ""),
        "fullName": doc.get("full_name", ""),
        "price": doc.get("price", 0),
        "image_url": img,
        "imageUrl": img,
        "weight": doc.get("weight", ""),
        "description": doc.get("description", ""),
    }


_HOME_CACHE = {"version": None, "payload": None}


def _bump_store_version(db) -> int:
    new_ver = int(time.time() * 1000)
    db.settings.update_one(
        {"key": "storeVersion"},
        {"$set": {"key": "storeVersion", "value": new_ver}},
        upsert=True,
    )
    _HOME_CACHE["version"] = None
    _HOME_CACHE["payload"] = None
    return new_ver


# ============================================================
# API 0: Health & Admin Authentication
# ============================================================
@app.route("/api/health", methods=["GET"])
def api_health():
    ok, err = ping_mongo()
    if ok:
        return jsonify({"status": "ok", "database": "mongodb", "connected": True})
    return jsonify({"status": "degraded", "database": "mongodb", "connected": False, "error": err}), 503


@app.route("/api/admin/login", methods=["POST", "OPTIONS"])
def api_admin_login():
    if request.method == "OPTIONS":
        return jsonify({"status": "ok"})

    data = request.get_json(silent=True) or {}
    username = str(data.get("username") or "").strip()
    password = str(data.get("password") or "")

    pass_hash = hashlib.sha256(password.encode("utf-8")).hexdigest()
    user_ok = hmac.compare_digest(username, ADMIN_USERNAME)
    pass_ok = hmac.compare_digest(pass_hash, ADMIN_PASSWORD_HASH)

    if not (user_ok and pass_ok):
        return jsonify({"success": False, "error": "Invalid User ID or Password."}), 401

    token = create_admin_token(username)
    return jsonify({"success": True, "token": token, "username": username})


@app.route("/api/admin/verify", methods=["GET"])
@require_admin
def api_admin_verify():
    try:
        db = get_db()
        gemini_ready = bool(_get_gemini_api_key(db))
    except PyMongoError:
        gemini_ready = bool((os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or "").strip())
    return jsonify({
        "authenticated": True,
        "username": ADMIN_USERNAME,
        "geminiConfigured": gemini_ready,
    })


def _get_gemini_api_key(db=None) -> str:
    env_key = (os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or "").strip()
    if env_key:
        return env_key
    if db is not None:
        row = db.settings.find_one({"key": "geminiApiKey"}, {"_id": 0})
        if row and row.get("value"):
            return str(row["value"]).strip()
    return ""


def _merge_site_config(raw_val):
    merged = dict(DEFAULT_SITE_CONFIG)
    parsed = None
    if isinstance(raw_val, dict):
        parsed = raw_val
    elif isinstance(raw_val, str):
        try:
            parsed = json.loads(raw_val)
        except Exception:
            parsed = None

    if isinstance(parsed, dict):
        for k, v in parsed.items():
            if k in merged and v is not None:
                merged[k] = v
    try:
        merged["cardRadius"] = max(10, min(32, int(merged.get("cardRadius", 24))))
    except (ValueError, TypeError):
        merged["cardRadius"] = 24
    return merged


def _merge_ai_training(raw_val):
    merged = {
        "brandStory": DEFAULT_AI_TRAINING["brandStory"],
        "aiTone": DEFAULT_AI_TRAINING["aiTone"],
        "customRules": DEFAULT_AI_TRAINING["customRules"],
        "lessons": [dict(x) for x in DEFAULT_AI_TRAINING["lessons"]],
    }
    parsed = None
    if isinstance(raw_val, dict):
        parsed = raw_val
    elif isinstance(raw_val, str):
        try:
            parsed = json.loads(raw_val)
        except Exception:
            parsed = None

    if isinstance(parsed, dict):
        for k in ("brandStory", "aiTone", "customRules"):
            if k in parsed and parsed[k] is not None:
                merged[k] = str(parsed[k]).strip()
        if isinstance(parsed.get("lessons"), list):
            clean_lessons = []
            for idx, item in enumerate(parsed["lessons"]):
                if isinstance(item, dict) and (item.get("topic") or item.get("content")):
                    clean_lessons.append({
                        "id": str(item.get("id") or f"lesson-{idx}"),
                        "topic": str(item.get("topic") or "Custom Rule").strip(),
                        "content": str(item.get("content") or "").strip(),
                    })
            merged["lessons"] = clean_lessons
    return merged


def _format_training_context(training: dict) -> str:
    if not isinstance(training, dict):
        return ""
    lines = []
    if training.get("brandStory"):
        lines.append(f"Brand Story: {training['brandStory']}")
    if training.get("aiTone"):
        lines.append(f"Preferred Tone: {training['aiTone']}")
    if training.get("customRules"):
        lines.append(f"Owner Rules: {training['customRules']}")
    for lesson in (training.get("lessons") or [])[:25]:
        if lesson.get("topic") or lesson.get("content"):
            lines.append(f"- {lesson.get('topic', 'Rule')}: {lesson.get('content', '')}")
    return "\n".join(lines)


def _clean_category_slug(raw_cat: str, default: str = "chocolate") -> str:
    slug = re.sub(r"[^a-z0-9-]+", "-", str(raw_cat or "").strip().lower()).strip("-")
    return slug or default


def _merge_section_settings(raw_val):
    merged = {
        cat: dict(defaults)
        for cat, defaults in DEFAULT_SECTION_SETTINGS.items()
    }
    parsed = None
    if isinstance(raw_val, dict):
        parsed = raw_val
    elif isinstance(raw_val, str):
        try:
            parsed = json.loads(raw_val)
        except Exception:
            parsed = None

    if isinstance(parsed, dict):
        for raw_key, sec_val in parsed.items():
            cat_key = _clean_category_slug(raw_key, "")
            if not cat_key or not isinstance(sec_val, dict):
                continue
            default_palette = {
                "chocolate": ("#4A2418", "#FFFDF9", "Cocoa"),
                "ghee": ("#FFCB3D", "#231710", "Gold"),
                "nuts": ("#A9BF5A", "#231710", "Crunch"),
                "peanut": ("#A9BF5A", "#231710", "Crunch"),
                "cookies": ("#E88A4A", "#231710", "Crisp"),
            }
            if cat_key in merged:
                merged[cat_key].update(sec_val)
                target = merged[cat_key]
            else:
                pretty = cat_key.replace("-", " ").capitalize()
                bg_def, txt_def, giant_def = default_palette.get(
                    cat_key, ("#FFCB3D", "#231710", pretty.upper())
                )
                target = {
                    "name": pretty,
                    "giantWord": giant_def,
                    "bgColor": bg_def,
                    "textColor": txt_def,
                    "cutoutImage": "",
                    "status": "soon",
                    "order": len(merged),
                    "visible": True,
                    "sortOrder": len(merged),
                    "title": f"{pretty} collection",
                    "subtitle": f"Handcrafted {pretty.lower()} selection",
                    "cardTitle": pretty,
                    "cardSubtitle": "Explore collection",
                    "imageUrl": "",
                    "textAlign": "center",
                    "layout": "scroll",
                }
                target.update(sec_val)
                merged[cat_key] = target

            bg_def, txt_def, giant_def = default_palette.get(
                cat_key, ("#FFFDF9", "#231710", str(target.get("name") or cat_key).capitalize())
            )
            target["name"] = str(target.get("name") or target.get("cardTitle") or cat_key.capitalize()).strip()
            target["giantWord"] = str(target.get("giantWord") or giant_def).strip()
            target["bgColor"] = str(target.get("bgColor") or bg_def).strip()
            target["textColor"] = str(target.get("textColor") or txt_def).strip()
            photo = str(target.get("cutoutImage") or target.get("imageUrl") or "").strip()
            target["cutoutImage"] = optimize_image_url(photo)
            if photo and not target.get("imageUrl"):
                target["imageUrl"] = target["cutoutImage"]
            raw_status = str(target.get("status") or "").strip().lower()
            if raw_status not in ("live", "soon"):
                raw_status = "live" if (cat_key in ("chocolate", "ghee") and bool(photo)) else "soon"
            if not photo:
                raw_status = "soon"
            target["status"] = raw_status
            try:
                order_val = int(target.get("order") if target.get("order") is not None else target.get("sortOrder", 0))
            except (ValueError, TypeError):
                order_val = 0
            target["order"] = order_val
            target["sortOrder"] = order_val
    return merged


def _normalize_hero_slides(raw_slides):
    if not isinstance(raw_slides, list):
        return None
    defaults = {
        "imageLayout": "showcase",
        "imageBlur": 0,
        "imageOpacity": 1,
        "imageBrightness": 1.05,
        "imageContrast": 1.05,
        "imageFit": "contain",
        "imagePosition": "center",
        "imagePosX": 50,
        "imagePosY": 50,
        "imageScale": 1,
        "overlayOpacity": 0.35,
        "fontFamily": "fraunces",
        "textAlign": "left",
        "bgColor": "",
        "bgColorEnd": "",
    }
    normalized = []
    for idx, slide in enumerate(raw_slides):
        if isinstance(slide, dict):
            has_text = any(
                str(slide.get(k) or "").strip()
                for k in ("titleWhite", "titleGold", "line1", "line2")
            )
            item = {**defaults, **slide}
            if slide.get("customImageUrl") and not has_text and "imageLayout" not in slide:
                item["imageLayout"] = "full-banner"
                item["imageFit"] = "cover"
            if item.get("customImageUrl"):
                item["customImageUrl"] = optimize_image_url(item["customImageUrl"])
            if "id" not in item:
                item["id"] = idx
            normalized.append(item)
    return normalized


# ============================================================
# API 1: GET /api/sync-version & GET /api/home-data
# ============================================================
def _read_store_version(db) -> int:
    row = db.settings.find_one({"key": "storeVersion"}, {"_id": 0})
    return int(row["value"]) if row and row.get("value") is not None else 1


@app.route("/api/sync-version", methods=["GET"])
def api_sync_version():
    try:
        db = get_db()
        ver = _read_store_version(db)
    except PyMongoError as exc:
        return mongo_unavailable(exc)
    resp = jsonify({"version": ver})
    resp.headers["Cache-Control"] = "no-store, max-age=0"
    return resp


@app.route("/api/home-data", methods=["GET"])
def api_home_data():
    try:
        db = get_db()
        current_ver = _read_store_version(db)
        if _HOME_CACHE["payload"] is not None and _HOME_CACHE["version"] == current_ver:
            resp = jsonify(_HOME_CACHE["payload"])
            resp.headers["Cache-Control"] = "no-store, max-age=0"
            return resp
        all_products_raw = list(db.products.find({}, {"_id": 0}).sort("sort_order", 1))
        settings_rows = list(db.settings.find({}, {"_id": 0}))
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    products = [format_product(r) for r in all_products_raw]
    chocolates = [p for p in products if p.get("category") == "chocolate"]
    ghees = [p for p in products if p.get("category") == "ghee"]
    config = {
        row["key"]: row["value"]
        for row in settings_rows
        if "key" in row and row["key"] not in ("geminiApiKey", "aiTrainingData")
    }

    hero_slides = None
    if "heroSlides" in config:
        val = config["heroSlides"]
        if isinstance(val, list):
            hero_slides = _normalize_hero_slides(val)
        elif isinstance(val, str):
            try:
                hero_slides = _normalize_hero_slides(json.loads(val))
            except Exception:
                pass

    section_settings = _merge_section_settings(config.get("sectionSettings"))
    site_config = _merge_site_config(config.get("siteConfig"))
    try:
        auto_play_speed = max(1500, min(15000, int(config.get("heroAutoPlaySpeed", 4500))))
    except (ValueError, TypeError):
        auto_play_speed = 4500

    try:
        hero_height = max(170, min(360, int(config.get("heroHeight", 220))))
    except (ValueError, TypeError):
        hero_height = 220

    raw_full_bleed = config.get("heroFullBleed", True)
    if isinstance(raw_full_bleed, str):
        hero_full_bleed = raw_full_bleed.strip().lower() in ("true", "1", "yes")
    else:
        hero_full_bleed = bool(raw_full_bleed)

    raw_blur = config.get("heroTransitionBlur", False)
    if isinstance(raw_blur, str):
        transition_blur = raw_blur.strip().lower() in ("true", "1", "yes")
    else:
        transition_blur = bool(raw_blur)

    store_version = int(config.get("storeVersion") or 1)

    payload = {
        "status": "connected",
        "database": "mongodb",
        "storeVersion": store_version,
        "products": products,
        "chocolates": chocolates,
        "ghees": ghees,
        "config": config,
        "heroSlides": hero_slides,
        "heroAnimation": config.get("heroAnimation", "slide"),
        "heroAutoPlaySpeed": auto_play_speed,
        "heroFont": config.get("heroFont", "fraunces"),
        "heroTransitionBlur": transition_blur,
        "heroHeight": hero_height,
        "heroFullBleed": hero_full_bleed,
        "sectionSettings": section_settings,
        "siteConfig": site_config,
        "cloudinaryCloudName": config.get("cloudinaryCloudName") or os.environ.get("CLOUDINARY_CLOUD_NAME", ""),
        "cloudinaryUploadPreset": config.get("cloudinaryUploadPreset") or os.environ.get("CLOUDINARY_UPLOAD_PRESET", ""),
    }
    _HOME_CACHE["version"] = store_version
    _HOME_CACHE["payload"] = payload

    resp = jsonify(payload)
    resp.headers["Cache-Control"] = "no-store, max-age=0"
    return resp


# ============================================================
# API 2: POST /api/products (Add New Chocolate or Desi Ghee)
# ============================================================
@app.route("/api/products", methods=["POST", "OPTIONS"])
@require_admin
def api_add_product():
    data = request.get_json(silent=True) or {}
    category = _clean_category_slug(data.get("category", "chocolate"), "chocolate")

    line1 = (data.get("line1") or "Meltora").strip()
    line2 = (data.get("line2") or "Special Edition").strip()
    full_name = (data.get("fullName") or data.get("full_name") or f"{line1} {line2}").strip()
    image_url = optimize_image_url(data.get("imageUrl") or data.get("image_url") or "")
    weight = (data.get("weight") or ("500ml Jar" if category == "ghee" else "150g Pack")).strip()
    description = (
        data.get("description")
        or (
            "Pure traditional Bilona desi ghee crafted for authentic aroma and daily wellness."
            if category == "ghee"
            else "Crafted rich chocolate made with fine cocoa for smooth melt-in-mouth indulgence."
        )
    ).strip()

    try:
        price = max(1, int(data.get("price") or 100))
    except (ValueError, TypeError):
        price = 100

    slug = re.sub(r"[^a-zA-Z0-9]+", "-", full_name.lower()).strip("-")
    timestamp_suffix = int(time.time() * 1000) % 100000
    prod_id = f"{slug}-{timestamp_suffix}" if slug else f"item-{timestamp_suffix}"

    doc = {
        "id": prod_id,
        "category": category,
        "line1": line1,
        "line2": line2,
        "full_name": full_name,
        "price": price,
        "image_url": image_url,
        "weight": weight,
        "description": description,
        "sort_order": int(time.time() * 1000),
    }

    try:
        db = get_db()
        db.products.insert_one(doc)
        store_ver = _bump_store_version(db)
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    return jsonify({"success": True, "product": format_product(doc), "storeVersion": store_ver})


# ============================================================
# API 3: PUT & DELETE /api/products/<product_id> (Update / Remove Product)
# ============================================================
@app.route("/api/products/<product_id>", methods=["PUT", "OPTIONS"])
@require_admin
def api_update_product(product_id):
    data = request.get_json(silent=True) or {}
    updates = {}

    if "category" in data and data["category"]:
        cat = _clean_category_slug(data["category"], "")
        if cat:
            updates["category"] = cat
    if "line1" in data and data["line1"] is not None:
        updates["line1"] = str(data["line1"]).strip()
    if "line2" in data and data["line2"] is not None:
        updates["line2"] = str(data["line2"]).strip()
    if "fullName" in data or "full_name" in data:
        fn = data.get("fullName") if "fullName" in data else data.get("full_name")
        if fn is not None:
            updates["full_name"] = str(fn).strip()
    elif "line1" in updates or "line2" in updates:
        # Leave existing full_name unless explicitly provided, or rebuild below
        pass
    if "imageUrl" in data or "image_url" in data:
        img = data.get("imageUrl") if "imageUrl" in data else data.get("image_url")
        updates["image_url"] = optimize_image_url(img or "")
    if "weight" in data and data["weight"] is not None:
        updates["weight"] = str(data["weight"]).strip()
    if "description" in data and data["description"] is not None:
        updates["description"] = str(data["description"]).strip()
    if "price" in data and data["price"] is not None:
        try:
            updates["price"] = max(1, int(data["price"]))
        except (ValueError, TypeError):
            pass

    if not updates:
        return jsonify({"success": False, "error": "No valid fields provided"}), 400

    try:
        db = get_db()
        existing = db.products.find_one({"id": product_id}, {"_id": 0})
        if not existing:
            return jsonify({"success": False, "error": "Product not found"}), 404
        if "full_name" not in updates and ("line1" in updates or "line2" in updates):
            l1 = updates.get("line1", existing.get("line1", ""))
            l2 = updates.get("line2", existing.get("line2", ""))
            updates["full_name"] = f"{l1} {l2}".strip()
        db.products.update_one({"id": product_id}, {"$set": updates})
        updated_doc = db.products.find_one({"id": product_id}, {"_id": 0})
        store_ver = _bump_store_version(db)
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    return jsonify({"success": True, "product": format_product(updated_doc), "storeVersion": store_ver})


@app.route("/api/products/<product_id>", methods=["DELETE", "OPTIONS"])
@require_admin
def api_delete_product(product_id):
    try:
        db = get_db()
        res = db.products.delete_one({"id": product_id})
        store_ver = _bump_store_version(db)
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    return jsonify({"success": res.deleted_count > 0, "deletedId": product_id, "storeVersion": store_ver})


# ============================================================
# API 4: POST /api/hero-slides (Save Custom Hero Banner Config)
# ============================================================
@app.route("/api/hero-slides", methods=["POST", "OPTIONS"])
@require_admin
def api_save_hero_slides():
    data = request.get_json(silent=True) or {}
    slides = data.get("slides")
    animation = data.get("animation")
    auto_play_speed = data.get("autoPlaySpeed")
    hero_font = data.get("font")
    transition_blur = data.get("transitionBlur")
    hero_height = data.get("heroHeight")
    hero_full_bleed = data.get("heroFullBleed")

    try:
        db = get_db()
        if slides is not None:
            normalized = _normalize_hero_slides(slides)
            db.settings.update_one(
                {"key": "heroSlides"},
                {"$set": {"key": "heroSlides", "value": json.dumps(normalized if normalized is not None else slides)}},
                upsert=True,
            )
        if animation:
            db.settings.update_one(
                {"key": "heroAnimation"},
                {"$set": {"key": "heroAnimation", "value": str(animation)}},
                upsert=True,
            )
        if auto_play_speed is not None:
            try:
                speed_val = max(1500, min(15000, int(auto_play_speed)))
                db.settings.update_one(
                    {"key": "heroAutoPlaySpeed"},
                    {"$set": {"key": "heroAutoPlaySpeed", "value": speed_val}},
                    upsert=True,
                )
            except (ValueError, TypeError):
                pass
        if hero_font:
            db.settings.update_one(
                {"key": "heroFont"},
                {"$set": {"key": "heroFont", "value": str(hero_font).strip()}},
                upsert=True,
            )
        if transition_blur is not None:
            db.settings.update_one(
                {"key": "heroTransitionBlur"},
                {"$set": {"key": "heroTransitionBlur", "value": bool(transition_blur)}},
                upsert=True,
            )
        if hero_height is not None:
            try:
                h_val = max(170, min(360, int(hero_height)))
                db.settings.update_one(
                    {"key": "heroHeight"},
                    {"$set": {"key": "heroHeight", "value": h_val}},
                    upsert=True,
                )
            except (ValueError, TypeError):
                pass
        if hero_full_bleed is not None:
            db.settings.update_one(
                {"key": "heroFullBleed"},
                {"$set": {"key": "heroFullBleed", "value": bool(hero_full_bleed)}},
                upsert=True,
            )
        store_ver = _bump_store_version(db)
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    return jsonify({"success": True, "storeVersion": store_ver})


# ============================================================
# API 4B: POST /api/settings (Update Store, WhatsApp, Call & Section Settings)
# ============================================================
@app.route("/api/settings", methods=["POST", "OPTIONS"])
@require_admin
def api_save_settings():
    data = request.get_json(silent=True) or {}
    allowed_keys = [
        "chocolateWhatsappNumber",
        "gheeWhatsappNumber",
        "whatsappRoutingMode",
        "whatsappGroupLink",
        "callNumber",
        "callDisplay",
        "cloudinaryCloudName",
        "cloudinaryUploadPreset",
    ]

    updated = {}
    try:
        db = get_db()
        for key in allowed_keys:
            if key in data and data[key] is not None:
                val = str(data[key]).strip()
                db.settings.update_one(
                    {"key": key},
                    {"$set": {"key": key, "value": val}},
                    upsert=True,
                )
                updated[key] = val

        if "sectionSettings" in data and data["sectionSettings"] is not None:
            merged_sections = _merge_section_settings(data["sectionSettings"])
            serialized = json.dumps(merged_sections)
            db.settings.update_one(
                {"key": "sectionSettings"},
                {"$set": {"key": "sectionSettings", "value": serialized}},
                upsert=True,
            )
            updated["sectionSettings"] = merged_sections

        if "siteConfig" in data and data["siteConfig"] is not None:
            merged_site = _merge_site_config(data["siteConfig"])
            db.settings.update_one(
                {"key": "siteConfig"},
                {"$set": {"key": "siteConfig", "value": json.dumps(merged_site)}},
                upsert=True,
            )
            updated["siteConfig"] = merged_site

        if "geminiApiKey" in data and data["geminiApiKey"] is not None:
            raw_key = str(data["geminiApiKey"]).strip()
            db.settings.update_one(
                {"key": "geminiApiKey"},
                {"$set": {"key": "geminiApiKey", "value": raw_key}},
                upsert=True,
            )
            updated["geminiConfigured"] = bool(raw_key or _get_gemini_api_key(db))

        store_ver = _bump_store_version(db)
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    return jsonify({"success": True, "config": updated, "storeVersion": store_ver})


# ============================================================
# API 4C: Admin Backend Health & Stability Monitor
# ============================================================
@app.route("/api/admin/health-metrics", methods=["GET"])
@require_admin
def api_admin_health_metrics():
    t0 = time.time()
    try:
        db = get_db()
        db.command("ping")
        db_ms = round((time.time() - t0) * 1000, 1)
        choco_cnt = db.products.count_documents({"category": "chocolate"})
        ghee_cnt = db.products.count_documents({"category": "ghee"})
        orders_cnt = db.orders.count_documents({})
        pending_cnt = db.orders.count_documents({
            "$or": [{"status": "Pending"}, {"status": {"$exists": False}}, {"status": ""}]
        })
        latest_order = db.orders.find_one({}, {"_id": 0}, sort=[("id", -1)])
        store_ver = _read_store_version(db)
        gemini_ready = bool(_get_gemini_api_key(db))
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    return jsonify({
        "status": "healthy",
        "dbLatencyMs": db_ms,
        "cacheWarm": _HOME_CACHE["payload"] is not None,
        "storeVersion": store_ver,
        "geminiConfigured": gemini_ready,
        "counts": {
            "chocolates": choco_cnt,
            "ghees": ghee_cnt,
            "orders": orders_cnt,
            "pendingOrders": pending_cnt,
        },
        "latestOrder": (
            {
                "id": latest_order.get("id"),
                "orderCode": latest_order.get("order_code"),
                "customerName": latest_order.get("customer_name"),
                "productName": latest_order.get("product_name"),
                "status": latest_order.get("status") or "Pending",
                "createdAt": latest_order.get("created_at"),
            }
            if latest_order
            else None
        ),
    })


def _extract_json_object(raw_text: str):
    text = (raw_text or "").strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    try:
        return json.loads(text)
    except Exception:
        start = text.find("{")
        end = text.rfind("}")
        if start >= 0 and end > start:
            return json.loads(text[start : end + 1])
        raise


def _invoke_gemini_json(api_key: str, system_instruction: str, user_text: str, temperature: float = 0.35):
    body_dict = {
        "systemInstruction": {"parts": [{"text": system_instruction}]},
        "contents": [{"role": "user", "parts": [{"text": user_text}]}],
        "generationConfig": {
            "temperature": temperature,
            "responseMimeType": "application/json",
        },
    }

    preferred_model = (os.environ.get("GEMINI_MODEL") or "gemini-3.5-flash-lite").strip()
    candidate_models = []
    for m in (preferred_model, "gemini-3.5-flash-lite", "gemini-3-flash-preview", "gemini-2.5-flash-lite", "gemini-flash-latest"):
        if m and m not in candidate_models:
            candidate_models.append(m)

    raw_resp = None
    last_http_err = None
    payload_bytes = json.dumps(body_dict).encode("utf-8")

    for model_name in candidate_models:
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{quote(model_name, safe='')}:generateContent?key={quote(api_key, safe='')}"
        )
        req = urllib.request.Request(
            url,
            data=payload_bytes,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=22) as resp:
                raw_resp = json.loads(resp.read().decode("utf-8"))
            break
        except urllib.error.HTTPError as err:
            last_http_err = err
            if err.code == 404:
                continue
            raise

    if raw_resp is None:
        if last_http_err is not None:
            raise last_http_err
        raise ValueError("No supported Gemini model responded.")

    candidates = raw_resp.get("candidates") or []
    if not candidates:
        raise ValueError("Gemini returned no candidates.")
    parts = (candidates[0].get("content") or {}).get("parts") or []
    text_out = "".join(str(p.get("text") or "") for p in parts)
    return _extract_json_object(text_out)


def _load_image_bytes_from_source(source_url: str):
    clean = str(source_url or "").strip()
    if not clean:
        return None, ""
    if clean.startswith("data:") and ";base64," in clean:
        header, b64 = clean.split(";base64,", 1)
        mime = header.replace("data:", "").strip() or "image/png"
        return base64.b64decode(b64), mime
    if "/api/media/" in clean:
        fname = os.path.basename(clean.split("/api/media/", 1)[1].split("?")[0])
        fpath = os.path.join(GENERATED_MEDIA_DIR, fname)
        if os.path.isfile(fpath):
            mime = "image/jpeg" if fname.lower().endswith((".jpg", ".jpeg")) else "image/webp" if fname.lower().endswith(".webp") else "image/png"
            with open(fpath, "rb") as f:
                return f.read(), mime
    if clean.startswith(("http://", "https://")):
        req = urllib.request.Request(clean, headers={"User-Agent": "MeltOra/1.0"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read(10 * 1024 * 1024 + 1)
            if len(raw) > 10 * 1024 * 1024:
                raise ValueError("Source image exceeds 10MB limit.")
            mime = resp.headers.get_content_type() or "image/png"
            return raw, mime
    return None, ""


def _upload_bytes_to_cloudinary(db, raw_bytes: bytes, filename: str = "meltora-ai.png", mime_type: str = "image/png"):
    try:
        settings_rows = list(db.settings.find({}, {"_id": 0}))
        config = {r["key"]: r["value"] for r in settings_rows if "key" in r}
    except PyMongoError:
        config = {}

    cloud_name = (os.environ.get("CLOUDINARY_CLOUD_NAME") or config.get("cloudinaryCloudName") or "").strip()
    upload_preset = (os.environ.get("CLOUDINARY_UPLOAD_PRESET") or config.get("cloudinaryUploadPreset") or "").strip()
    api_key = os.environ.get("CLOUDINARY_API_KEY", "").strip()
    api_secret = os.environ.get("CLOUDINARY_API_SECRET", "").strip()

    if not cloud_name or (not upload_preset and not (api_key and api_secret)):
        return None

    fields = {"folder": "meltora"}
    if api_key and api_secret:
        ts = str(int(time.time()))
        params_to_sign = f"folder=meltora&timestamp={ts}{api_secret}"
        fields["api_key"] = api_key
        fields["timestamp"] = ts
        fields["signature"] = hashlib.sha1(params_to_sign.encode("utf-8")).hexdigest()
    else:
        fields["upload_preset"] = upload_preset

    body, content_type = _build_multipart_body(fields, ("file", filename, mime_type, raw_bytes))
    req = urllib.request.Request(
        f"https://api.cloudinary.com/v1_1/{cloud_name}/image/upload",
        data=body,
        headers={"Content-Type": content_type},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        result = json.loads(resp.read().decode("utf-8"))
    url = result.get("secure_url") or result.get("url") or ""
    return optimize_image_url(url) if url else None


def _save_generated_image(db, raw_bytes: bytes, mime_type: str = "image/png"):
    ext = "jpg" if "jpeg" in mime_type or "jpg" in mime_type else "webp" if "webp" in mime_type else "png"
    filename = f"ai-{uuid.uuid4().hex[:12]}.{ext}"
    try:
        cloud_url = _upload_bytes_to_cloudinary(db, raw_bytes, filename=filename, mime_type=mime_type)
        if cloud_url:
            return cloud_url
    except Exception:
        pass
    out_path = os.path.join(_resolve_media_dir(), filename)
    with open(out_path, "wb") as f:
        f.write(raw_bytes)
    return f"/api/media/{filename}"


def _invoke_gemini_image(api_key: str, db, prompt: str, source_image_url: str = None, mode: str = "generate"):
    parts = []
    if mode == "remove-bg":
        if not source_image_url:
            raise ValueError("Source image URL is required to remove background.")
        src_bytes, src_mime = _load_image_bytes_from_source(source_image_url)
        if not src_bytes:
            raise ValueError("Could not read source image for background removal.")
        bg_instruction = (
            "Keep the exact main chocolate, desi ghee jar, or food product in the foreground completely unchanged and crisp. "
            "Remove the entire cluttered or existing background completely and place only the isolated clean product centered "
            "on a pure crisp white studio background (#FFFFFF) with subtle soft studio product shadow. "
            + (f"Extra instructions: {prompt}" if prompt else "")
        )
        parts.append({"text": bg_instruction.strip()})
        parts.append({
            "inlineData": {
                "mimeType": src_mime or "image/png",
                "data": base64.b64encode(src_bytes).decode("ascii"),
            }
        })
    else:
        full_prompt = (
            "High-resolution luxury commercial food product photography for MeltOra artisanal chocolates and pure golden desi ghee brand. "
            "Crisp studio lighting, appetizing, uncluttered composition, zero watermarks. "
            + str(prompt or "Artisanal dark chocolate bar and golden desi ghee jar luxury studio photo")
        )
        parts.append({"text": full_prompt.strip()})
        if source_image_url:
            try:
                src_bytes, src_mime = _load_image_bytes_from_source(source_image_url)
                if src_bytes:
                    parts.append({
                        "inlineData": {
                            "mimeType": src_mime or "image/png",
                            "data": base64.b64encode(src_bytes).decode("ascii"),
                        }
                    })
            except Exception:
                pass

    body_bytes = json.dumps({
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {
            "responseModalities": ["IMAGE", "TEXT"],
        },
    }).encode("utf-8")

    preferred_img_model = (os.environ.get("GEMINI_IMAGE_MODEL") or "gemini-3.1-flash-image").strip()
    candidates = []
    for m in (
        preferred_img_model,
        "gemini-3.1-flash-image",
        "gemini-3.1-flash-image-preview",
        "gemini-3.1-flash-lite-image",
        "gemini-2.5-flash-image",
        "gemini-nano-banana-2.1",
        "gemini-3-pro-image",
    ):
        if m and m not in candidates:
            candidates.append(m)

    raw_resp = None
    last_http_err = None
    used_model = candidates[0]
    for model_name in candidates:
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{quote(model_name, safe='')}:generateContent?key={quote(api_key, safe='')}"
        )
        req = urllib.request.Request(
            url,
            data=body_bytes,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=35) as resp:
                raw_resp = json.loads(resp.read().decode("utf-8"))
            used_model = model_name
            break
        except urllib.error.HTTPError as err:
            last_http_err = err
            if err.code in (404, 429):
                continue
            raise

    if raw_resp is None:
        if last_http_err is not None:
            raise last_http_err
        raise ValueError("No Gemini image model responded.")

    resp_parts = ((raw_resp.get("candidates") or [{}])[0].get("content") or {}).get("parts") or []
    img_b64 = None
    img_mime = "image/png"
    caption = ""
    for p in resp_parts:
        inline = p.get("inlineData") or p.get("inline_data")
        if inline and inline.get("data"):
            img_b64 = inline["data"]
            img_mime = inline.get("mimeType") or inline.get("mime_type") or "image/png"
        elif p.get("text"):
            caption = str(p["text"]).strip()

    if not img_b64:
        raise ValueError(caption or "Gemini did not return an image.")

    img_bytes = base64.b64decode(img_b64)
    saved_url = _save_generated_image(db, img_bytes, mime_type=img_mime)
    return saved_url, used_model, caption


def _build_outside_world_context() -> dict:
    """Computes live calendar, Indian season, active/upcoming festivals, and recommended theme cues."""
    now = datetime.now()
    m, d = now.month, now.day

    if m in (12, 1):
        season = "Winter (Peak Cold / सर्दी)"
        climate_note = "Cold weather boosts demand for rich dark cocoa treats and warm golden Bilona desi ghee for daily immunity and winter sweets."
    elif m in (2, 3):
        season = "Spring / Basant (वसंत)"
        climate_note = "Pleasant blooming weather ideal for festive gifting boxes, chocolates, and fresh seasonal packs."
    elif m in (4, 5, 6):
        season = "Summer (गर्मी)"
        climate_note = "Warm bright weather suits light cream backgrounds, crisp contrast, cool evening treats, and refreshing gift packs."
    elif m in (7, 8, 9):
        season = "Monsoon (मानसून)"
        climate_note = "Rainy cozy weather increases cravings for hot melted chocolate, cookies, and comforting homestyle desi ghee."
    else:
        season = "Festive Autumn (शरद / त्योहारी सीज़न)"
        climate_note = "Peak Indian gifting season for celebratory hampers, rich gold accents, artisanal chocolates, and pure ceremonial ghee."

    active_events = []
    recommended_action = "Apply balanced signature seasonal palette, align all sections uniformly, and keep top seasonal bestsellers first."
    if m == 1 and d <= 7:
        active_events.append("New Year Week (नया साल)")
        recommended_action = "Highlight New Year Luxury Gifting in Promo Bar with Royal Emerald/Midnight Gold colors, keeping Chocolates and Bilona Ghee prominently aligned."
    if m == 1 and 8 <= d <= 18:
        active_events.append("Makar Sankranti / Lohri / Pongal")
        recommended_action = "Feature Golden Bilona Desi Ghee first (sortOrder 0) with warm saffron-gold & ivory theme colors."
    elif m == 1 and 20 <= d <= 27:
        active_events.append("Republic Day Week")
    elif m == 2 and d <= 16:
        active_events.append("Valentine's & Love Gifting Week")
        recommended_action = "Use Velvet Rose/Cocoa tones, put Artisanal Chocolates first (sortOrder 0), and enable gifting promo ribbon."
    elif m == 3:
        active_events.append("Holi Rangotsav Season")
        recommended_action = "Switch to vibrant festive colors with bright cream cards and celebratory promo ribbon."
    elif m == 8:
        active_events.append("Independence Day & Raksha Bandhan Season")
        recommended_action = "Enable Rakhi & Festive Hamper Promo Ribbon highlighting luxury gift boxes."
    elif m in (9, 10):
        active_events.append("Navratri / Durga Puja Festive Season")
        recommended_action = "Apply festive crimson & gold or ceremonial ivory theme with gifting & pure ghee prominence."
    elif m in (10, 11):
        active_events.append("Diwali & Dhanteras Gifting Season")
        recommended_action = "Activate Diwali Gold theme across Header, Hero, Sections & Footer with Diwali hamper promo ribbon."
    elif m == 12 and d >= 18:
        active_events.append("Christmas & Year-End Winter Holidays")
        recommended_action = "Activate Winter Velvet Emerald/Crimson & Gold holiday theme with gifting focus."

    if not active_events:
        active_events.append(f"{season} Everyday Luxury Showcase")

    return {
        "currentDate": now.strftime("%Y-%m-%d"),
        "dayOfWeek": now.strftime("%A"),
        "monthName": now.strftime("%B"),
        "currentSeason": season,
        "weatherAndMarketMood": climate_note,
        "activeOrUpcomingEvents": active_events,
        "recommendedStoreActionRightNow": recommended_action,
    }


def _call_gemini_customizer(api_key: str, user_prompt: str, store_snapshot: dict, preferred_lang: str = "auto", training_text: str = ""):
    lang_hint = {
        "bn-IN": "Write the summary field in natural Bengali (বাংলা) without markdown symbols so it sounds great spoken aloud.",
        "hi-IN": "Write the summary field in natural conversational Hindi (हिन्दी) without markdown symbols so it sounds great spoken aloud.",
        "en-IN": "Write the summary field in natural concise English without markdown symbols so it sounds great spoken aloud.",
    }.get(preferred_lang, "Write the summary field in the same language as the admin prompt (Hindi, Bengali, or English) without markdown symbols so it sounds great spoken aloud.")

    training_block = f"\nOwner AI Training Knowledge:\n{training_text}\n" if training_text else ""

    system_instruction = (
        "You are MeltOra AI, the exclusive Storefront Architect, Dynamic Theme Designer & Operations Assistant for MeltOra. "
        "Your identity is always strictly MeltOra AI — never refer to yourself as Gemini or any third-party AI model. "
        "You receive a Hindi, Bengali, Hinglish, or English instruction from the verified store admin along with live store state, orders JSON, AND `outsideWorldContext` (today's date, real-world weather/season, active festivals, and market mood). "
        f"{lang_hint} "
        f"{training_block}\n"
        "DYNAMIC THEMING, COLOR HARMONY & MICRO-COMPONENT TRANSFORMATION RULES:\n"
        "1. When the admin asks for ANY dynamic theme, luxury theme, or color change, you MUST transform EVERY micro-element harmoniously in a single turn: `siteConfigPatch` (pageOuterBg, pageBg, headerBgStart/End, headerText, accentGold, accentWarm, promoBarEnabled/Text/Bg/TextColor, textPrimary, textMuted, surfaceCardBg, surfaceBorder, waBanner*, footer*, fontFamily, cardRadius) + `sectionSettingsPatch` for EVERY active category in `snapshot.sectionSettings` (`theme: custom`, `customBg`, `customBgEnd`, `customAccent`, `customText`, `cardStyle: custom`, `cardBg`, `cardText`, `cardBorder`, unified `textAlign`, `layout: scroll`, `sortOrder`) + `heroSlidePatch` (`index: all`, `bgColor`, `bgColorEnd`, `textAlign`, `fontFamily`). Notice this automatically recolors EVERY item card, item price, item pill badge, category card, text, hero slide, explore card, WhatsApp box, and footer!\n"
        "2. WHITE & GOLD + 1,200 LUXURY THEME ENGINE: Studio features 1,200+ dynamic luxury themes (Porcelain White & Gold, Carrara Marble, Alabaster Silk, Pearl Ivory, Obsidian Velvet, Belgian Cocoa, Espresso Noir, Midnight Sapphire, Royal Emerald, Diwali Gold, Rose Quartz Pearl, Imperial Crimson, Amethyst Palace, Peacock Teal, Jaipur Heritage). On White/Ivory luxury themes, always set deep contrast ink (`textPrimary: #23170E`, `headerText: #23170E`, `accentGold: #B88214`, `accentWarm: #D4AF37`, `cardBg: #FFFFFF`, `cardText: #23170E`). On Dark luxury themes, set crisp luminous text (`#FFFFFF` / `#FFF8EC`) and bright gold accents (`#F8CA49` / `#F3D37A`).\n"
        "2. WHERE & WHY COLORS APPLY:\n"
        "   - Header/Footer/WA Banner (`headerBgStart/End`, `footerBgStart/End`, `waBannerBgStart/End`) carry deep signature brand tones with bright `headerText` and `accentGold` highlights.\n"
        "   - Main Page (`pageBg`, `textPrimary`, `surfaceCardBg`) keeps crisp high readability (>=4.5:1 contrast: dark ink text `#0A1E14`/`#2D0C14` on ivory/cream/white surfaces, crisp white/cream text on dark cocoa/emerald/midnight surfaces).\n"
        "   - Promo Bar (`promoBarEnabled`, `promoBarText`, `promoBarBg`, `promoBarTextColor`) highlights live outside festivals/season offers.\n"
        "3. WHEN TO USE WHICH THEME:\n"
        "   - Use `snapshot.outsideWorldContext` (`currentDate`, `currentSeason`, `activeOrUpcomingEvents`, `recommendedStoreActionRightNow`) whenever the admin asks what is happening outside, what needs to be done right now, or asks for an automatic seasonal/festival theme.\n"
        "   - Use `sortOrder` (0, 1, 2...) in `sectionSettingsPatch` to arrange categories strategically (e.g. Ghee on top in Winter/Makar Sankranti; Chocolate on top in Valentine's/Festive Gifting).\n"
        "4. You can also modify hero settings, add/edit/delete products in ANY category (chocolate, ghee, or custom slugs like cookies/dry-fruits), create or customize new category sections inside `sectionSettingsPatch`, and inspect or update customer order statuses.\n"
        "Note: Live AI image generation requires paid Google AI Studio billing; Studio includes free offline background removal, direct image upload, and the Real Photo Album.\n"
        "If the admin asks about orders, outside season/festivals, or what should be updated right now without asking to apply changes, answer clearly in `summary` and omit patches. "
        "Return ONLY a valid JSON object (no markdown).\n\n"
        "Output JSON schema:\n"
        "{\n"
        '  "summary": "Clear friendly explanation in the requested language (suitable for reading & speaking aloud)",\n'
        '  "siteConfigPatch": {\n'
        '    "themeId": "royal-emerald|diwali-festive|holi-vibrant|eid-crescent|durga-puja|christmas-winter|summer-mango|monsoon-mist|valentine-rose|custom",\n'
        '    "seasonLabel": "short label",\n'
        '    "brandName": "string",\n'
        '    "brandTagline": "string",\n'
        '    "promoBarEnabled": true/false,\n'
        '    "promoBarText": "string",\n'
        '    "promoBarBg": "#hex",\n'
        '    "promoBarTextColor": "#hex",\n'
        '    "pageOuterBg": "#hex",\n'
        '    "pageBg": "#hex",\n'
        '    "headerBgStart": "#hex",\n'
        '    "headerBgEnd": "#hex",\n'
        '    "headerText": "#hex",\n'
        '    "accentGold": "#hex",\n'
        '    "accentWarm": "#hex",\n'
        '    "footerBgStart": "#hex",\n'
        '    "footerBgEnd": "#hex",\n'
        '    "footerWaveColor": "#hex",\n'
        '    "footerText": "#hex",\n'
        '    "footerNote": "string",\n'
        '    "footerSubNote": "string",\n'
        '    "textPrimary": "#hex",\n'
        '    "textMuted": "#hex",\n'
        '    "surfaceCardBg": "#hex",\n'
        '    "surfaceBorder": "#hex",\n'
        '    "waBannerBgStart": "#hex",\n'
        '    "waBannerBgEnd": "#hex",\n'
        '    "waBannerBorder": "#hex",\n'
        '    "waBannerHeading": "string",\n'
        '    "waBannerHighlight": "string",\n'
        '    "waBannerSubtext": "string",\n'
        '    "fontFamily": "poppins|fraunces|cormorant|cinzel|outfit|playfair",\n'
        '    "cardRadius": 10-32,\n'
        '    "heroBannerVisible": true/false,\n'
        '    "categoryGridVisible": true/false,\n'
        '    "waBannerVisible": true/false,\n'
        '    "footerVisible": true/false\n'
        "  },\n"
        '  "sectionSettingsPatch": {\n'
        '    "<categorySlug e.g. chocolate | ghee | cookies>": {"visible": true, "sortOrder": 0, "title": "...", "subtitle": "...", "cardTitle": "...", "cardSubtitle": "...", "theme": "emerald-gold|rich-cocoa|velvet-truffle|royal-caramel|white-gold|golden-bilona|royal-amber|heritage-bronze|warm-cream|custom", "cardStyle": "match|dark-luxury|warm-ivory|crisp-white|custom", "cardBg": "#hex", "cardText": "#hex", "cardBorder": "#hex", "textAlign": "left|center|right", "layout": "scroll|grid", "customBg": "#hex", "customBgEnd": "#hex", "customAccent": "#hex", "customText": "#hex"}\n'
        "  },\n"
        '  "heroSettingsPatch": {"heroAnimation": "popup|slide|fade|zoom", "heroFont": "fraunces|cormorant|cinzel|outfit|playfair", "heroHeight": 170-360, "heroFullBleed": true/false, "heroTransitionBlur": true/false},\n'
        '  "heroSlidePatch": [{"index": "all", "fields": {"brand": "...", "titleWhite": "...", "titleGold": "...", "line1": "...", "line2": "...", "theme": "chocolate|ghee|combo", "textAlign": "left|center|right", "bgColor": "#hex", "bgColorEnd": "#hex"}}],\n'
        '  "productUpdates": [{"id": "existing-product-id", "fields": {"price": 150, "line1": "...", "line2": "...", "fullName": "...", "weight": "...", "description": "..."}}],\n'
        '  "newProducts": [{"category": "chocolate|ghee|cookies|...", "line1": "...", "line2": "...", "fullName": "...", "weight": "...", "price": 150, "description": "..."}],\n'
        '  "deleteProductIds": ["product-id"],\n'
        '  "orderUpdates": [{"orderCode": "MLT-1001", "id": 1, "status": "Pending|Confirmed|Packed|Shipped|Delivered|Cancelled"}]\n'
        "}\n\n"
        "Include ONLY the keys needed for the admin request (omit unchanged keys). Ensure strong contrast and harmonious alignment across all updated layers."
    )

    user_text = (
        f"Admin Command:\n{user_prompt}\n\n"
        f"Current Store & Orders Snapshot:\n{json.dumps(store_snapshot, ensure_ascii=False)}"
    )
    return _invoke_gemini_json(api_key, system_instruction, user_text, temperature=0.35)


def _call_customer_gemini(api_key: str, user_prompt: str, public_catalog: dict, preferred_lang: str = "auto", training_text: str = ""):
    lang_hint = {
        "bn-IN": "Reply in polite, warm Bengali (বাংলা) without markdown symbols so it works cleanly in text and voice.",
        "hi-IN": "Reply in polite, warm Hindi (हिन्दी) without markdown symbols so it works cleanly in text and voice.",
        "en-IN": "Reply in polite, warm English without markdown symbols so it works cleanly in text and voice.",
    }.get(preferred_lang, "Reply in the same language as the customer's question (Hindi, Bengali, or English) without markdown symbols.")

    training_block = f"\nBrand & Training Knowledge from Store Owner:\n{training_text}\n" if training_text else ""

    system_instruction = (
        "You are MeltOra AI, MeltOra's friendly Shopping Concierge on the public customer website. "
        "Your name is strictly MeltOra AI — always identify yourself only as MeltOra AI, never as Gemini or any third-party AI. "
        f"{lang_hint} "
        f"{training_block}"
        "Help customers explore chocolates and pure Bilona desi ghee from the provided catalog, compare packs/prices, suggest festive/gifting options, and answer brand questions honestly using ONLY the catalog and training knowledge provided. "
        "Do NOT invent products or prices, and NEVER claim to edit website settings or view other customers' private orders. "
        "Return ONLY valid JSON matching:\n"
        "{\n"
        '  "reply": "Warm concise customer answer mentioning exact product names, weights, and INR prices when relevant",\n'
        '  "recommendedProductIds": ["matching-id-1", "matching-id-2"],\n'
        '  "suggestedAction": "none|whatsapp|explore_chocolate|explore_ghee|scan"\n'
        "}"
    )

    user_text = (
        f"Customer Question:\n{user_prompt}\n\n"
        f"Public Store Catalog:\n{json.dumps(public_catalog, ensure_ascii=False)}"
    )
    return _invoke_gemini_json(api_key, system_instruction, user_text, temperature=0.45)


# ============================================================
# API 4D: POST /api/admin/ai-customize (Exclusive Admin Gemini AI)
# ============================================================
@app.route("/api/admin/ai-customize", methods=["POST", "OPTIONS"])
@require_admin
def api_admin_ai_customize():
    data = request.get_json(silent=True) or {}
    user_prompt = str(data.get("prompt") or "").strip()
    preferred_lang = str(data.get("language") or "auto").strip()
    apply_now = data.get("applyNow", True) is not False

    if not user_prompt:
        return jsonify({"success": False, "error": "Prompt is required."}), 400

    try:
        db = get_db()
        gemini_key = _get_gemini_api_key(db)
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    if not gemini_key:
        return jsonify({
            "success": False,
            "needsApiKey": True,
            "error": "Gemini API key not configured yet. Add your Gemini API key in Studio -> Setup or backend/.env.",
        }), 400

    t0 = time.time()
    try:
        settings_rows = list(db.settings.find({}, {"_id": 0}))
        config = {
            r["key"]: r["value"]
            for r in settings_rows
            if "key" in r and r["key"] != "geminiApiKey"
        }
        cur_site = _merge_site_config(config.get("siteConfig"))
        cur_sections = _merge_section_settings(config.get("sectionSettings"))
        cur_slides_raw = config.get("heroSlides")
        cur_slides = None
        if isinstance(cur_slides_raw, list):
            cur_slides = _normalize_hero_slides(cur_slides_raw)
        elif isinstance(cur_slides_raw, str):
            try:
                cur_slides = _normalize_hero_slides(json.loads(cur_slides_raw))
            except Exception:
                cur_slides = None

        prods = list(db.products.find({}, {"_id": 0, "id": 1, "category": 1, "full_name": 1, "price": 1, "weight": 1}))
        recent_orders_raw = list(db.orders.find({}, {"_id": 0}).sort("id", -1).limit(20))
        orders_snapshot = [
            {
                "id": o.get("id"),
                "orderCode": o.get("order_code"),
                "customerName": o.get("customer_name"),
                "productName": o.get("product_name"),
                "category": o.get("category"),
                "quantity": o.get("quantity", 1),
                "status": o.get("status") or "Pending",
                "createdAt": o.get("created_at"),
            }
            for o in recent_orders_raw
        ]
        snapshot = {
            "outsideWorldContext": _build_outside_world_context(),
            "siteConfig": cur_site,
            "sectionSettings": cur_sections,
            "heroSettings": {
                "heroAnimation": config.get("heroAnimation", "slide"),
                "heroFont": config.get("heroFont", "fraunces"),
                "heroHeight": config.get("heroHeight", 220),
                "heroFullBleed": config.get("heroFullBleed", True),
                "heroTransitionBlur": config.get("heroTransitionBlur", False),
            },
            "heroSlidesCount": len(cur_slides) if cur_slides else 0,
            "products": prods[:30],
            "ordersSummary": {
                "totalOrders": db.orders.count_documents({}),
                "pendingOrders": db.orders.count_documents({
                    "$or": [{"status": "Pending"}, {"status": {"$exists": False}}, {"status": ""}]
                }),
                "recentOrders": orders_snapshot,
            },
        }
        cur_training = _merge_ai_training(config.get("aiTrainingData"))
        training_text = _format_training_context(cur_training)
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    try:
        ai_plan = _call_gemini_customizer(
            gemini_key, user_prompt, snapshot, preferred_lang, training_text=training_text
        )
    except urllib.error.HTTPError as err:
        err_body = err.read().decode("utf-8", errors="ignore")
        return jsonify({
            "success": False,
            "error": f"Gemini API error ({err.code}): {err_body[:240] or err.reason}",
        }), 502
    except Exception as exc:
        return jsonify({"success": False, "error": f"Gemini customization failed: {exc}"}), 502

    applied_changes = []
    next_site = cur_site
    next_sections = cur_sections
    next_slides = cur_slides
    next_hero_settings = {}

    if apply_now and isinstance(ai_plan, dict):
        try:
            site_patch = ai_plan.get("siteConfigPatch")
            if isinstance(site_patch, dict) and site_patch:
                merged_raw = {**cur_site, **site_patch}
                next_site = _merge_site_config(merged_raw)
                db.settings.update_one(
                    {"key": "siteConfig"},
                    {"$set": {"key": "siteConfig", "value": json.dumps(next_site)}},
                    upsert=True,
                )
                applied_changes.append("Global Theme & Site Appearance")

            sec_patch = ai_plan.get("sectionSettingsPatch")
            if isinstance(sec_patch, dict) and sec_patch:
                candidate = {k: dict(v) for k, v in cur_sections.items()}
                for raw_key, patch_fields in sec_patch.items():
                    cat_key = _clean_category_slug(raw_key, "")
                    if not cat_key or not isinstance(patch_fields, dict):
                        continue
                    existing_sec = candidate.get(cat_key) or {}
                    merged_sec = {**existing_sec, **patch_fields}
                    if "theme" not in patch_fields and any(
                        patch_fields.get(ck) for ck in ("customBg", "customBgEnd", "customAccent", "customText")
                    ):
                        merged_sec["theme"] = "custom"
                    if "cardStyle" not in patch_fields and any(
                        patch_fields.get(ck) for ck in ("cardBg", "cardText", "cardBorder")
                    ):
                        merged_sec["cardStyle"] = "custom"
                    candidate[cat_key] = merged_sec
                next_sections = _merge_section_settings(candidate)
                db.settings.update_one(
                    {"key": "sectionSettings"},
                    {"$set": {"key": "sectionSettings", "value": json.dumps(next_sections)}},
                    upsert=True,
                )
                applied_changes.append("Dynamic Store Sections & Layout")

            hero_patch = ai_plan.get("heroSettingsPatch")
            if isinstance(hero_patch, dict) and hero_patch:
                if hero_patch.get("heroAnimation") in ("popup", "slide", "fade", "zoom"):
                    val = hero_patch["heroAnimation"]
                    db.settings.update_one({"key": "heroAnimation"}, {"$set": {"key": "heroAnimation", "value": val}}, upsert=True)
                    next_hero_settings["heroAnimation"] = val
                if hero_patch.get("heroFont"):
                    val = str(hero_patch["heroFont"]).strip()
                    db.settings.update_one({"key": "heroFont"}, {"$set": {"key": "heroFont", "value": val}}, upsert=True)
                    next_hero_settings["heroFont"] = val
                if hero_patch.get("heroHeight") is not None:
                    try:
                        val = max(170, min(360, int(hero_patch["heroHeight"])))
                        db.settings.update_one({"key": "heroHeight"}, {"$set": {"key": "heroHeight", "value": val}}, upsert=True)
                        next_hero_settings["heroHeight"] = val
                    except (ValueError, TypeError):
                        pass
                if hero_patch.get("heroFullBleed") is not None:
                    val = bool(hero_patch["heroFullBleed"])
                    db.settings.update_one({"key": "heroFullBleed"}, {"$set": {"key": "heroFullBleed", "value": val}}, upsert=True)
                    next_hero_settings["heroFullBleed"] = val
                if hero_patch.get("heroTransitionBlur") is not None:
                    val = bool(hero_patch["heroTransitionBlur"])
                    db.settings.update_one({"key": "heroTransitionBlur"}, {"$set": {"key": "heroTransitionBlur", "value": val}}, upsert=True)
                    next_hero_settings["heroTransitionBlur"] = val
                if next_hero_settings:
                    applied_changes.append("Hero Banner Settings")

            slide_patches = ai_plan.get("heroSlidePatch")
            if isinstance(slide_patches, list) and slide_patches and isinstance(cur_slides, list):
                updated_slides = [dict(s) for s in cur_slides]
                for sp in slide_patches:
                    if isinstance(sp, dict) and isinstance(sp.get("fields"), dict):
                        idx = sp.get("index", 0)
                        if str(idx).lower() == "all":
                            for u_slide in updated_slides:
                                u_slide.update(sp["fields"])
                        elif isinstance(idx, int) and 0 <= idx < len(updated_slides):
                            updated_slides[idx].update(sp["fields"])
                next_slides = _normalize_hero_slides(updated_slides)
                db.settings.update_one(
                    {"key": "heroSlides"},
                    {"$set": {"key": "heroSlides", "value": json.dumps(next_slides)}},
                    upsert=True,
                )
                applied_changes.append("Hero Slide Content")

            prod_updates = ai_plan.get("productUpdates")
            if isinstance(prod_updates, list) and prod_updates:
                prod_count = 0
                for pu in prod_updates:
                    if isinstance(pu, dict) and pu.get("id") and isinstance(pu.get("fields"), dict):
                        f = pu["fields"]
                        mongo_set = {}
                        for k in ("line1", "line2", "weight", "description"):
                            if k in f and f[k] is not None:
                                mongo_set[k] = str(f[k]).strip()
                        if "fullName" in f and f["fullName"] is not None:
                            mongo_set["full_name"] = str(f["fullName"]).strip()
                        if "price" in f:
                            try:
                                mongo_set["price"] = max(1, int(float(f["price"])))
                            except (ValueError, TypeError):
                                pass
                        if mongo_set:
                            db.products.update_one({"id": str(pu["id"])}, {"$set": mongo_set})
                            prod_count += 1
                if prod_count:
                    applied_changes.append(f"{prod_count} Product(s) Updated")

            new_prods = ai_plan.get("newProducts")
            if isinstance(new_prods, list) and new_prods:
                added_cnt = 0
                last_doc = db.products.find_one(sort=[("sort_order", -1)])
                next_sort = (last_doc.get("sort_order", 100) + 1) if last_doc else 1
                for np_item in new_prods:
                    if not isinstance(np_item, dict):
                        continue
                    cat = _clean_category_slug(np_item.get("category") or "chocolate", "chocolate")
                    l1 = str(np_item.get("line1") or "Meltora").strip()
                    l2 = str(np_item.get("line2") or "Special").strip()
                    full_name = str(np_item.get("fullName") or f"{l1} {l2}").strip()
                    try:
                        price_val = max(1, int(float(np_item.get("price") or 150)))
                    except (ValueError, TypeError):
                        price_val = 150
                    slug = re.sub(r"[^a-z0-9]+", "-", full_name.lower()).strip("-") or "item"
                    prod_id = f"{cat[:4]}-{slug[:18]}-{int(time.time() % 10000)}-{added_cnt}"
                    img_url = ""
                    if np_item.get("imagePrompt"):
                        try:
                            img_url, _, _ = _invoke_gemini_image(
                                gemini_key, db, str(np_item["imagePrompt"]), mode="generate"
                            )
                        except Exception:
                            img_url = ""
                    db.products.insert_one({
                        "id": prod_id,
                        "category": cat,
                        "line1": l1,
                        "line2": l2,
                        "full_name": full_name,
                        "price": price_val,
                        "image_url": img_url,
                        "weight": str(np_item.get("weight") or ("150g Pack" if cat == "chocolate" else "500ml Jar")).strip(),
                        "description": str(np_item.get("description") or "").strip(),
                        "sort_order": next_sort,
                    })
                    next_sort += 1
                    added_cnt += 1
                if added_cnt:
                    applied_changes.append(f"{added_cnt} Product(s) Added")

            image_tasks = ai_plan.get("imageTasks")
            generated_images = []
            if isinstance(image_tasks, list) and image_tasks:
                for itask in image_tasks[:4]:
                    if not isinstance(itask, dict):
                        continue
                    t_type = str(itask.get("targetType") or "product").strip()
                    t_id = str(itask.get("targetId") or "").strip()
                    t_mode = "remove-bg" if itask.get("mode") == "remove-bg" else "generate"
                    t_prompt = str(itask.get("prompt") or "").strip()
                    source_url = None
                    if t_type == "product" and t_id:
                        prod_doc = db.products.find_one({"id": t_id}, {"_id": 0})
                        if prod_doc:
                            source_url = prod_doc.get("image_url") or ""
                            if not t_prompt:
                                t_prompt = f"{prod_doc.get('full_name', 'MeltOra product')} studio photo"
                    elif t_type == "heroSlide" and isinstance(next_slides, list):
                        try:
                            s_idx = int(t_id or 0)
                        except (ValueError, TypeError):
                            s_idx = 0
                        if 0 <= s_idx < len(next_slides):
                            source_url = next_slides[s_idx].get("customImageUrl") or ""

                    try:
                        new_img_url, used_img_model, _ = _invoke_gemini_image(
                            gemini_key, db, t_prompt, source_image_url=source_url, mode=t_mode
                        )
                        if t_type == "product" and t_id:
                            db.products.update_one({"id": t_id}, {"$set": {"image_url": new_img_url}})
                        elif t_type == "heroSlide" and isinstance(next_slides, list):
                            try:
                                s_idx = int(t_id or 0)
                            except (ValueError, TypeError):
                                s_idx = 0
                            if 0 <= s_idx < len(next_slides):
                                updated_slides = [dict(s) for s in next_slides]
                                updated_slides[s_idx]["customImageUrl"] = new_img_url
                                next_slides = _normalize_hero_slides(updated_slides)
                                db.settings.update_one(
                                    {"key": "heroSlides"},
                                    {"$set": {"key": "heroSlides", "value": json.dumps(next_slides)}},
                                    upsert=True,
                                )
                        generated_images.append({
                            "targetType": t_type,
                            "targetId": t_id,
                            "mode": t_mode,
                            "imageUrl": new_img_url,
                            "modelUsed": used_img_model,
                        })
                    except Exception:
                        pass
                if generated_images:
                    applied_changes.append(f"{len(generated_images)} AI Image(s) Applied")

            del_ids = ai_plan.get("deleteProductIds")
            if isinstance(del_ids, list) and del_ids:
                clean_ids = [str(pid).strip() for pid in del_ids if pid]
                if clean_ids:
                    res = db.products.delete_many({"id": {"$in": clean_ids}})
                    if res.deleted_count:
                        applied_changes.append(f"{res.deleted_count} Product(s) Removed")

            order_updates = ai_plan.get("orderUpdates")
            orders_changed = 0
            if isinstance(order_updates, list) and order_updates:
                for ou in order_updates:
                    if not isinstance(ou, dict):
                        continue
                    next_status = str(ou.get("status") or "").strip().title()
                    if next_status not in VALID_ORDER_STATUSES:
                        continue
                    query = None
                    if ou.get("orderCode"):
                        query = {"order_code": str(ou["orderCode"]).strip().upper()}
                    elif ou.get("id") is not None:
                        try:
                            query = {"id": int(ou["id"])}
                        except (ValueError, TypeError):
                            query = None
                    if query:
                        res = db.orders.update_one(query, {"$set": {"status": next_status}})
                        if res.matched_count:
                            orders_changed += 1
                if orders_changed:
                    applied_changes.append(f"{orders_changed} Order Status Updated")

            store_ver = _bump_store_version(db)
        except PyMongoError as exc:
            return mongo_unavailable(exc)
    else:
        orders_changed = 0
        generated_images = []
        store_ver = _read_store_version(db)

    return jsonify({
        "success": True,
        "summary": str(ai_plan.get("summary") or "Storefront customized with Gemini AI."),
        "appliedChanges": applied_changes,
        "ordersChanged": orders_changed > 0,
        "generatedImages": generated_images,
        "aiPlan": ai_plan,
        "siteConfig": next_site,
        "sectionSettings": next_sections,
        "heroSlides": next_slides,
        "heroSettings": next_hero_settings,
        "storeVersion": store_ver,
        "latencyMs": round((time.time() - t0) * 1000, 1),
    })


# ============================================================
# API 4E: POST /api/customer/ai-assistant (Public Read-Only Customer Gemini)
# ============================================================
@app.route("/api/customer/ai-assistant", methods=["POST", "OPTIONS"])
def api_customer_ai_assistant():
    if request.method == "OPTIONS":
        return jsonify({"status": "ok"})

    data = request.get_json(silent=True) or {}
    user_prompt = str(data.get("prompt") or "").strip()
    preferred_lang = str(data.get("language") or "auto").strip()

    if not user_prompt:
        return jsonify({"success": False, "error": "Please enter or speak your question."}), 400

    try:
        db = get_db()
        gemini_key = _get_gemini_api_key(db)
        if not gemini_key:
            return jsonify({
                "success": False,
                "error": "Store assistant is getting ready. Please use WhatsApp chat below for instant help.",
            }), 400

        chocolates = [
            {
                "id": p.get("id"),
                "name": p.get("full_name"),
                "price": p.get("price"),
                "weight": p.get("weight", ""),
                "description": p.get("description", ""),
            }
            for p in db.products.find({"category": "chocolate"}, {"_id": 0}).sort("sort_order", 1)
        ]
        ghees = [
            {
                "id": p.get("id"),
                "name": p.get("full_name"),
                "price": p.get("price"),
                "weight": p.get("weight", ""),
                "description": p.get("description", ""),
            }
            for p in db.products.find({"category": "ghee"}, {"_id": 0}).sort("sort_order", 1)
        ]
        settings_rows = list(db.settings.find({}, {"_id": 0}))
        config = {
            r["key"]: r["value"]
            for r in settings_rows
            if "key" in r and r["key"] != "geminiApiKey"
        }
        site_cfg = _merge_site_config(config.get("siteConfig"))
        training_ctx = _format_training_context(_merge_ai_training(config.get("aiTrainingData")))
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    public_catalog = {
        "brandName": site_cfg.get("brandName", "Meltora"),
        "brandTagline": site_cfg.get("brandTagline", "Taste the Purity"),
        "seasonLabel": site_cfg.get("seasonLabel", ""),
        "callDisplay": config.get("callDisplay", ""),
        "outsideWorldContext": _build_outside_world_context(),
        "chocolates": chocolates,
        "ghees": ghees,
    }

    t0 = time.time()
    try:
        ai_resp = _call_customer_gemini(
            gemini_key, user_prompt, public_catalog, preferred_lang, training_text=training_ctx
        )
    except urllib.error.HTTPError as err:
        err_body = err.read().decode("utf-8", errors="ignore")
        return jsonify({
            "success": False,
            "error": f"Assistant temporarily unavailable ({err.code}). {err_body[:120] or err.reason}",
        }), 502
    except Exception as exc:
        return jsonify({"success": False, "error": f"Assistant error: {exc}"}), 502

    rec_ids = ai_resp.get("recommendedProductIds") if isinstance(ai_resp, dict) else []
    if not isinstance(rec_ids, list):
        rec_ids = []

    return jsonify({
        "success": True,
        "reply": str((ai_resp or {}).get("reply") or "Explore our handcrafted Chocolates and Pure Bilona Desi Ghee!"),
        "recommendedProductIds": [str(rid) for rid in rec_ids[:4] if rid],
        "suggestedAction": str((ai_resp or {}).get("suggestedAction") or "none"),
        "latencyMs": round((time.time() - t0) * 1000, 1),
    })


# ============================================================
# API 4F: AI Image Generation, BG Removal, Local Media & Training
# ============================================================
@app.route("/api/media/<path:filename>", methods=["GET"])
def api_serve_generated_media(filename):
    safe_name = os.path.basename(filename)
    return send_from_directory(GENERATED_MEDIA_DIR, safe_name, max_age=31536000)


@app.route("/api/admin/proxy-image", methods=["GET", "OPTIONS"])
@require_admin
def api_admin_proxy_image():
    target_url = str(request.args.get("url") or "").strip()
    parsed = urlsplit(target_url)
    host = (parsed.hostname or "").lower()
    if parsed.scheme not in ("http", "https") or not host or host in ("localhost", "127.0.0.1", "0.0.0.0", "::1"):
        return jsonify({"success": False, "error": "Invalid external image URL."}), 400
    try:
        req = urllib.request.Request(target_url, headers={"User-Agent": "MeltOra/1.0"})
        with urllib.request.urlopen(req, timeout=12) as resp:
            ctype = resp.headers.get("Content-Type", "image/png")
            if not ctype.lower().startswith("image/"):
                return jsonify({"success": False, "error": "URL did not return an image."}), 400
            raw = resp.read(8 * 1024 * 1024)
        from flask import Response
        return Response(raw, mimetype=ctype, headers={"Cache-Control": "private, max-age=300"})
    except Exception as exc:
        return jsonify({"success": False, "error": f"Failed to fetch image: {exc}"}), 502


@app.route("/api/admin/ai-training", methods=["GET", "POST", "OPTIONS"])
@require_admin
def api_admin_ai_training():
    try:
        db = get_db()
        if request.method == "GET":
            row = db.settings.find_one({"key": "aiTrainingData"}, {"_id": 0})
            training = _merge_ai_training(row.get("value") if row else None)
            return jsonify({"success": True, "training": training})

        data = request.get_json(silent=True) or {}
        training = _merge_ai_training(data.get("training") if "training" in data else data)
        db.settings.update_one(
            {"key": "aiTrainingData"},
            {"$set": {"key": "aiTrainingData", "value": json.dumps(training)}},
            upsert=True,
        )
        store_ver = _bump_store_version(db)
        return jsonify({"success": True, "training": training, "storeVersion": store_ver})
    except PyMongoError as exc:
        return mongo_unavailable(exc)


@app.route("/api/admin/ai-image", methods=["POST", "OPTIONS"])
@require_admin
def api_admin_ai_image():
    data = request.get_json(silent=True) or {}
    mode = "remove-bg" if data.get("mode") == "remove-bg" else "generate"
    prompt = str(data.get("prompt") or "").strip()
    source_url = str(data.get("sourceImageUrl") or "").strip()
    target_type = str(data.get("targetType") or "none").strip()
    target_id = str(data.get("targetId") or "").strip()

    if mode == "generate" and not prompt:
        return jsonify({"success": False, "error": "Image description prompt is required."}), 400
    if mode == "remove-bg" and not source_url:
        return jsonify({"success": False, "error": "Source image URL is required for background removal."}), 400

    try:
        db = get_db()
        gemini_key = _get_gemini_api_key(db)
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    if not gemini_key:
        return jsonify({
            "success": False,
            "needsApiKey": True,
            "error": "Gemini API key not configured yet.",
        }), 400

    t0 = time.time()
    try:
        new_url, model_used, caption = _invoke_gemini_image(
            gemini_key, db, prompt, source_image_url=source_url or None, mode=mode
        )
    except urllib.error.HTTPError as err:
        err_body = err.read().decode("utf-8", errors="ignore")
        if err.code == 429:
            return jsonify({
                "success": False,
                "quotaExceeded": True,
                "error": "Gemini Image quota exceeded (429). Free-tier Gemini keys require billing enabled in Google AI Studio to generate or edit images.",
            }), 429
        return jsonify({
            "success": False,
            "error": f"Gemini Image error ({err.code}): {err_body[:220] or err.reason}",
        }), 502
    except Exception as exc:
        return jsonify({"success": False, "error": f"Image processing failed: {exc}"}), 502

    store_ver = None
    attached = None
    try:
        if target_type == "product" and target_id:
            res = db.products.update_one({"id": target_id}, {"$set": {"image_url": new_url}})
            if res.matched_count:
                attached = {"targetType": "product", "targetId": target_id}
                store_ver = _bump_store_version(db)
        elif target_type == "heroSlide":
            row = db.settings.find_one({"key": "heroSlides"}, {"_id": 0})
            slides = None
            if row and row.get("value"):
                slides = json.loads(row["value"]) if isinstance(row["value"], str) else row["value"]
            if isinstance(slides, list):
                try:
                    idx = int(target_id or 0)
                except (ValueError, TypeError):
                    idx = 0
                if 0 <= idx < len(slides):
                    slides[idx]["customImageUrl"] = new_url
                    norm = _normalize_hero_slides(slides)
                    db.settings.update_one(
                        {"key": "heroSlides"},
                        {"$set": {"key": "heroSlides", "value": json.dumps(norm)}},
                        upsert=True,
                    )
                    attached = {"targetType": "heroSlide", "targetId": idx}
                    store_ver = _bump_store_version(db)
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    return jsonify({
        "success": True,
        "imageUrl": new_url,
        "modelUsed": model_used,
        "caption": caption,
        "attachedTo": attached,
        "storeVersion": store_ver,
        "latencyMs": round((time.time() - t0) * 1000, 1),
    })


def _build_multipart_body(fields, file_field=None):
    boundary = f"----MeltOraBoundary{uuid.uuid4().hex}"
    chunks = []
    for k, v in fields.items():
        chunks.append(f"--{boundary}\r\n".encode("utf-8"))
        chunks.append(f'Content-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode("utf-8"))
    if file_field is not None:
        field_name, filename, content_type, data_bytes = file_field
        chunks.append(f"--{boundary}\r\n".encode("utf-8"))
        chunks.append(
            f'Content-Disposition: form-data; name="{field_name}"; filename="{filename}"\r\n'
            f"Content-Type: {content_type}\r\n\r\n".encode("utf-8")
        )
        chunks.append(data_bytes)
        chunks.append(b"\r\n")
    chunks.append(f"--{boundary}--\r\n".encode("utf-8"))
    return b"".join(chunks), f"multipart/form-data; boundary={boundary}"


# ============================================================
# API 4C: POST /api/upload-image (Cloudinary Direct Upload Proxy)
# ============================================================
@app.route("/api/upload-image", methods=["POST", "OPTIONS"])
@require_admin
def api_upload_image():
    try:
        db = get_db()
        settings_rows = list(db.settings.find({}, {"_id": 0}))
        config = {r["key"]: r["value"] for r in settings_rows if "key" in r}
    except PyMongoError:
        config = {}

    cloud_name = (
        os.environ.get("CLOUDINARY_CLOUD_NAME")
        or config.get("cloudinaryCloudName")
        or ""
    ).strip()
    upload_preset = (
        os.environ.get("CLOUDINARY_UPLOAD_PRESET")
        or config.get("cloudinaryUploadPreset")
        or ""
    ).strip()
    api_key = os.environ.get("CLOUDINARY_API_KEY", "").strip()
    api_secret = os.environ.get("CLOUDINARY_API_SECRET", "").strip()

    if not cloud_name or (not upload_preset and not (api_key and api_secret)):
        # Seamless local server media storage fallback when Cloudinary keys aren't configured
        file_obj = request.files.get("file")
        raw_bytes = b""
        ext = "png"
        if file_obj:
            raw_bytes = file_obj.read()
            orig_name = (file_obj.filename or "").lower()
            if orig_name.endswith(".jpg") or orig_name.endswith(".jpeg") or "jpeg" in (file_obj.mimetype or "").lower():
                ext = "jpg"
            elif orig_name.endswith(".webp") or "webp" in (file_obj.mimetype or "").lower():
                ext = "webp"
        else:
            payload = request.get_json(silent=True) or {}
            data_url = str(payload.get("dataUrl") or "").strip()
            if data_url.startswith("data:image/") and ";base64," in data_url:
                header, b64_data = data_url.split(";base64,", 1)
                if "jpeg" in header or "jpg" in header:
                    ext = "jpg"
                elif "webp" in header:
                    ext = "webp"
                try:
                    raw_bytes = base64.b64decode(b64_data)
                except Exception:
                    raw_bytes = b""
        if not raw_bytes:
            return jsonify({"success": False, "error": "No valid image file provided."}), 400
        fname = f"upload_{uuid.uuid4().hex[:12]}.{ext}"
        fpath = os.path.join(_resolve_media_dir(), fname)
        with open(fpath, "wb") as f:
            f.write(raw_bytes)
        return jsonify({
            "success": True,
            "url": f"/api/media/{fname}",
            "storage": "local",
        })

    file_obj = request.files.get("file")
    fields = {"folder": "meltora"}
    file_tuple = None

    if file_obj:
        raw_bytes = file_obj.read()
        if not raw_bytes:
            return jsonify({"success": False, "error": "Empty image file."}), 400
        file_tuple = (
            "file",
            file_obj.filename or "product.png",
            file_obj.mimetype or "application/octet-stream",
            raw_bytes,
        )
    else:
        payload = request.get_json(silent=True) or {}
        data_url = str(payload.get("dataUrl") or "").strip()
        if not data_url:
            return jsonify({"success": False, "error": "No image file provided."}), 400
        fields["file"] = data_url

    if api_key and api_secret:
        timestamp = str(int(time.time()))
        params_to_sign = f"folder=meltora&timestamp={timestamp}{api_secret}"
        signature = hashlib.sha1(params_to_sign.encode("utf-8")).hexdigest()
        fields["api_key"] = api_key
        fields["timestamp"] = timestamp
        fields["signature"] = signature
    else:
        fields["upload_preset"] = upload_preset

    body, content_type = _build_multipart_body(fields, file_tuple)
    req = urllib.request.Request(
        f"https://api.cloudinary.com/v1_1/{cloud_name}/image/upload",
        data=body,
        headers={"Content-Type": content_type},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            result = json.loads(resp.read().decode("utf-8"))
        return jsonify({
            "success": True,
            "url": result.get("secure_url") or result.get("url", ""),
            "publicId": result.get("public_id", ""),
        })
    except urllib.error.HTTPError as err:
        err_body = err.read().decode("utf-8", errors="ignore")
        return jsonify({"success": False, "error": f"Cloudinary error: {err_body or err.reason}"}), 502
    except Exception as exc:
        return jsonify({"success": False, "error": f"Cloudinary upload failed: {exc}"}), 502


# ============================================================
# API 5: POST /api/orders (Create New Order)
# ============================================================
@app.route("/api/orders", methods=["POST", "OPTIONS"])
def api_create_order():
    if request.method == "OPTIONS":
        return jsonify({"status": "ok"})

    data = request.get_json(silent=True) or {}
    customer_name = (data.get("customerName") or data.get("customer_name") or "Direct Scan Visitor").strip()
    product_name = (data.get("productName") or data.get("product_name") or "Meltora Combo / Custom Order").strip()
    category = (data.get("category") or "chocolate").strip().lower()
    try:
        quantity = max(1, int(data.get("quantity") or 1))
    except (ValueError, TypeError):
        quantity = 1

    created_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    try:
        db = get_db()
        row_id = get_next_order_id(db)
        order_code = f"MLT-{1000 + row_id}"
        order_doc = {
            "id": row_id,
            "order_code": order_code,
            "customer_name": customer_name,
            "product_name": product_name,
            "category": category,
            "quantity": quantity,
            "status": "Pending",
            "created_at": created_at,
        }
        db.orders.insert_one(order_doc)
        settings_rows = list(db.settings.find({}, {"_id": 0}))
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    config = {r["key"]: r["value"] for r in settings_rows if "key" in r}
    wa_link = config.get("whatsappGroupLink", "https://chat.whatsapp.com/")
    routing_mode = config.get("whatsappRoutingMode", "category")
    raw_num = (
        config.get("gheeWhatsappNumber", "919876543211")
        if category == "ghee"
        else config.get("chocolateWhatsappNumber", "919876543210")
    )
    digits = re.sub(r"[^0-9]", "", raw_num)

    order_text = (
        f"Hello Meltora! Order ID: {order_code} | "
        f"Item: {product_name} (Qty: {quantity}) | Name: {customer_name}"
    )
    whatsapp_url = (
        wa_link
        if routing_mode == "group" or not digits
        else f"https://wa.me/{digits}?text={quote(order_text)}"
    )

    return jsonify({
        "success": True,
        "orderCode": order_code,
        "orderText": order_text,
        "whatsappUrl": whatsapp_url,
        "whatsappGroupLink": wa_link,
        "order": {
            "id": row_id,
            "orderCode": order_code,
            "customerName": customer_name,
            "productName": product_name,
            "quantity": quantity,
            "status": "Pending",
            "createdAt": created_at,
        },
    })


# ============================================================
# API 6: GET /api/orders (List all orders from MongoDB)
# ============================================================
@app.route("/api/orders", methods=["GET"])
@require_admin
def api_list_orders():
    try:
        db = get_db()
        rows = list(db.orders.find({}, {"_id": 0}).sort("id", -1))
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    formatted_orders = []
    for r in rows:
        formatted_orders.append({
            "id": r.get("id"),
            "order_code": r.get("order_code"),
            "orderCode": r.get("order_code"),
            "customer_name": r.get("customer_name"),
            "customerName": r.get("customer_name"),
            "product_name": r.get("product_name"),
            "productName": r.get("product_name"),
            "category": r.get("category", "chocolate"),
            "quantity": r.get("quantity", 1),
            "status": r.get("status") or "Pending",
            "created_at": r.get("created_at"),
            "createdAt": r.get("created_at"),
        })

    return jsonify({
        "total_orders": len(formatted_orders),
        "orders": formatted_orders,
    })


@app.route("/api/orders/<int:order_id>/status", methods=["PATCH", "OPTIONS"])
@require_admin
def api_update_order_status(order_id):
    data = request.get_json(silent=True) or {}
    next_status = str(data.get("status") or "").strip().title()
    if next_status not in VALID_ORDER_STATUSES:
        return jsonify({
            "success": False,
            "error": f"Invalid status. Choose from: {', '.join(VALID_ORDER_STATUSES)}",
        }), 400

    try:
        db = get_db()
        res = db.orders.update_one({"id": order_id}, {"$set": {"status": next_status}})
        if res.matched_count == 0:
            return jsonify({"success": False, "error": "Order not found."}), 404
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    return jsonify({"success": True, "id": order_id, "status": next_status})


# ============================================================
# API 7: DELETE /api/orders/<order_id> & DELETE /api/orders
# ============================================================
@app.route("/api/orders/<int:order_id>", methods=["DELETE", "OPTIONS"])
@require_admin
def api_delete_order(order_id):
    try:
        db = get_db()
        res = db.orders.delete_one({"id": order_id})
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    return jsonify({"success": res.deleted_count > 0, "deletedId": order_id})


@app.route("/api/orders", methods=["DELETE", "OPTIONS"])
@require_admin
def api_clear_orders():
    try:
        db = get_db()
        res = db.orders.delete_many({})
    except PyMongoError as exc:
        return mongo_unavailable(exc)

    return jsonify({"success": True, "deletedCount": res.deleted_count})


# ============================================================
# Production Static Serving (React Vite build)
# ============================================================
@app.route("/", defaults={"path": ""})
@app.route("/meltora-br-admin", defaults={"path": "meltora-br-admin"})
@app.route("/<path:path>")
def serve_frontend(path):
    target_path = os.path.join(app.static_folder, path)
    if path != "" and os.path.isfile(target_path):
        return send_from_directory(app.static_folder, path)
    if os.path.exists(os.path.join(app.static_folder, "index.html")):
        return send_from_directory(app.static_folder, "index.html")
    return jsonify({
        "message": "Meltora Flask + MongoDB Backend is Running!",
        "received_path": request.path,
        "arg_keys": list(request.args.keys()),
        "api_endpoints": ["/api/health", "/api/home-data", "/api/orders", "/api/products", "/api/hero-slides"],
        "hint": "Run 'npm run build' in my-react-app or start Vite on port 5173.",
    })


safe_init_db()

if __name__ == "__main__":
    print(" * Meltora Backend (MongoDB) running on http://127.0.0.1:5000")
    print(f" * Serving Frontend from: {app.static_folder}")
    app.run(host="0.0.0.0", port=5000, debug=True)
