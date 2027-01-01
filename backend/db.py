import json
import os
from dotenv import load_dotenv
from pymongo import MongoClient, ReturnDocument
from pymongo.errors import PyMongoError

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))


def _clean_env(val: str, default: str = "") -> str:
    cleaned = (val or default).strip()
    if len(cleaned) >= 2 and cleaned[0] == cleaned[-1] and cleaned[0] in ('"', "'"):
        cleaned = cleaned[1:-1].strip()
    return cleaned


MONGO_URI = _clean_env(
    os.environ.get("MONGODB_URI") or os.environ.get("MONGO_URI"),
    "mongodb://127.0.0.1:27017",
)
MONGO_DB_NAME = _clean_env(os.environ.get("MONGO_DB_NAME"), "meltora") or "meltora"

DEFAULT_SECTION_SETTINGS = {
    "chocolate": {
        "visible": True,
        "sortOrder": 0,
        "emoji": "🍫",
        "title": "Our Chocolate Collection",
        "subtitle": "Velvety artisanal cocoa & handcrafted indulgence",
        "cardTitle": "Chocolate",
        "cardSubtitle": "Explore Rich Taste",
        "imageUrl": "/images/choco-bars-real.jpg",
        "theme": "custom",
        "cardStyle": "custom",
        "cardBg": "#FFFFFF",
        "cardText": "#23170E",
        "cardBorder": "#D4AF37",
        "textAlign": "center",
        "layout": "scroll",
        "customBg": "#FFFFFF",
        "customBgEnd": "#FAF1DC",
        "customAccent": "#B88214",
        "customText": "#23170E",
    },
    "ghee": {
        "visible": True,
        "sortOrder": 1,
        "emoji": "🍯",
        "title": "Our Desi Ghee Collection",
        "subtitle": "Traditional Bilona purity & golden nutrition",
        "cardTitle": "দেশি ঘি",
        "cardSubtitle": "শুদ্ধতার আসল স্বাদ",
        "imageUrl": "/images/desi-ghee-real.jpg",
        "theme": "custom",
        "cardStyle": "custom",
        "cardBg": "#FFFDF7",
        "cardText": "#23170E",
        "cardBorder": "#D4AF37",
        "textAlign": "center",
        "layout": "scroll",
        "customBg": "#FFFEFA",
        "customBgEnd": "#F8ECD0",
        "customAccent": "#B88214",
        "customText": "#23170E",
    },
}

DEFAULT_SITE_CONFIG = {
    "themeId": "white-gold-luxury",
    "seasonLabel": "White & Gold Luxury",
    "brandName": "Meltora",
    "brandTagline": "Pure Luxury Artisanal Craft",
    "promoBarEnabled": True,
    "promoBarText": "Signature White & Gold Collection • Handcrafted Chocolates & Pure Bilona Ghee",
    "promoBarBg": "#FCF5E1",
    "promoBarTextColor": "#754F06",
    "pageOuterBg": "#EFE6D4",
    "pageBg": "#FFFEFB",
    "headerBgStart": "#FFFFFF",
    "headerBgEnd": "#FDF7E6",
    "headerText": "#23170E",
    "accentGold": "#B88214",
    "accentWarm": "#D4AF37",
    "footerBgStart": "#FFFFFF",
    "footerBgEnd": "#F7ECD2",
    "footerWaveColor": "#EAD6AA",
    "footerText": "#2B1E12",
    "footerNote": "© 2026 Meltora. All Rights Reserved.",
    "footerSubNote": "Pure Gold Standards • Explore • WhatsApp",
    "textPrimary": "#23170E",
    "textMuted": "#6E583B",
    "surfaceCardBg": "#FFFFFF",
    "surfaceBorder": "#E8D7B0",
    "waBannerBgStart": "#FFFFFF",
    "waBannerBgEnd": "#FBF1D9",
    "waBannerBorder": "#D4AF37",
    "waBannerHeading": "Scan Pack. Explore Luxury.",
    "waBannerHighlight": "Order on WhatsApp!",
    "waBannerSubtext": "Experience pure MeltOra Chocolates & Bilona Desi Ghee in royal White & Gold standards. Direct WhatsApp & Call ordering.",
    "fontFamily": "fraunces",
    "cardRadius": 24,
    "heroBannerVisible": True,
    "categoryGridVisible": True,
    "waBannerVisible": True,
    "footerVisible": True,
}

DEFAULT_AI_TRAINING = {
    "brandStory": "MeltOra is an artisanal luxury D2C food brand offering handcrafted chocolates, 100% pure traditional Bilona cow desi ghee, and seasonal curated treats designed for festive gifting and daily purity.",
    "aiTone": "warm, luxurious, honest, concise, design-smart",
    "customRules": (
        "Always keep theme changes cohesive top-to-bottom across Header, Promo Ribbon, Hero Banner, Category Explorer, Collection Sections, Product Cards, WhatsApp Banner, and Footer. "
        "Maintain strong text contrast (light text on dark surfaces, deep ink text on light surfaces), keep section text alignment uniform (center by default), and arrange sections via sortOrder based on the live outside season or active festival. "
        "In customer chat, highlight pure ingredients, exact weights, and INR pricing and guide buyers smoothly to Cart or WhatsApp/Call."
    ),
    "lessons": [
        {
            "id": "purity-promise",
            "topic": "Purity & Bilona Process",
            "content": "Our Desi Ghee is prepared using traditional Bilona churning from pure cow milk without preservatives, and our chocolates use rich cocoa with artisanal craft.",
        },
        {
            "id": "gifting-combos",
            "topic": "Festive & Corporate Gifting",
            "content": "Chocolates, Desi Ghee jars, and custom categories can be bundled into festive & corporate gift hampers directly via Cart, Call & Order, or WhatsApp.",
        },
        {
            "id": "color-architecture",
            "topic": "Where Every Color Goes (Site & Card Map)",
            "content": (
                "Header (headerBgStart/End, headerText, accentGold) anchors brand prestige. "
                "Promo Bar (promoBarEnabled, promoBarBg, promoBarTextColor, promoBarText) announces live festivals, weather specials, or New Year offers. "
                "Page Canvas (pageOuterBg desktop backdrop, pageBg main sheet, textPrimary, textMuted, surfaceCardBg, surfaceBorder) sets readability. "
                "Each Collection Section (sectionSettingsPatch.<category>: theme, customBg/End/Accent/Text, cardStyle, cardBg/Text/Border, textAlign, layout, sortOrder) styles cards & product rows cleanly with WhatsApp Box & Footer matching the Header palette."
            ),
        },
        {
            "id": "seasonal-festival-calendar",
            "topic": "When & Which Colors / Arrangement Apply (Calendar Rules)",
            "content": (
                "Jan / Winter & New Year: Midnight Royal Emerald (#0B2217) or Deep Cocoa + Champagne Gold (#F8CA49), promote Winter Wellness & New Year gifting; place Desi Ghee & Dark Chocolates at sortOrder 0-1. "
                "Mid-Jan (Makar Sankranti / Lohri): Warm Saffron Gold & Ivory Bronze, highlight Bilona Desi Ghee first (sortOrder 0). "
                "Feb (Valentine's Week): Velvet Rose & Deep Maroon cocoa with Blush Cream cards, feature Artisanal Chocolates first (sortOrder 0). "
                "Mar (Holi): Festive Magenta (#5E1156), Sunny Gold (#FACC15) & Crisp White cards. "
                "Apr-Jun (Summer): Fresh Alphonso Gold & Light Cool Ivory with airy grid/scroll cards. "
                "Jul-Sep (Monsoon & Rakhi): Misty Emerald/Slate Teal, Warm Caramel Cocoa & Rakhi Gifting Hamper promo bar. "
                "Oct-Nov (Durga Puja & Diwali): Royal Crimson/Maroon (#4A1120), Rich Diya Gold (#FFD24C) & Warm Cream cards with celebratory gifting combos. "
                "Dec (Christmas & Year-End): Pine Emerald, Ruby Garnet & Snow Cream accents."
            ),
        },
        {
            "id": "layout-alignment-rules",
            "topic": "Arrangement, Alignment & Storefront Flow",
            "content": (
                "Top-to-bottom flow: (1) Promo Ribbon -> (2) Header -> (3) Hero Banner (clean visual focus, fraunces/cormorant/outfit fonts, popup/slide effect) -> "
                "(4) Horizontal Category Explorer cards -> (5) Ordered Collection Sections (horizontal scroll rows with clean rounded photo cards, unified textAlign across sections) -> "
                "(6) WhatsApp/QR Banner -> (7) Footer. Always update ALL layers harmoniously when changing a theme."
            ),
        },
        {
            "id": "luxury-micro-themes",
            "topic": "1,200+ Luxury Themes & White-Gold Micro Elements",
            "content": (
                "The default storefront standard is White & Gold Luxury (#FFFFFF / #FFFEFB porcelain white + #B88214 / #D4AF37 antique gold + #23170E espresso ink), alongside 1,200+ dynamic luxury themes across White & Gold, Warm Ivory, Dark Luxury, Royal Jewel, and Festive moods. "
                "When switching themes dynamically, update EVERY micro-element together: header pills, promo bar, all hero slides (`index: all`), every category section (`customBg`, `customAccent`, `customText`), every individual product item card (`cardStyle: custom`, `cardBg`, `cardText`, `cardBorder`, pill badges, View buttons), WhatsApp banner, and footer."
            ),
        },
    ],
}

DEFAULT_SETTINGS = {
    "chocolateWhatsappNumber": "919876543210",
    "gheeWhatsappNumber": "919876543211",
    "whatsappRoutingMode": "category",
    "whatsappGroupLink": "https://chat.whatsapp.com/YOUR_GROUP_INVITE_CODE",
    "callNumber": "+919876543210",
    "callDisplay": "+91 98765 43210",
    "cloudinaryCloudName": "",
    "cloudinaryUploadPreset": "",
    "heroAnimation": "slide",
    "heroAutoPlaySpeed": 4500,
    "heroFont": "fraunces",
    "heroTransitionBlur": False,
    "heroHeight": 220,
    "heroFullBleed": True,
    "storeVersion": 1,
    "sectionSettings": json.dumps(DEFAULT_SECTION_SETTINGS),
    "siteConfig": json.dumps(DEFAULT_SITE_CONFIG),
    "aiTrainingData": json.dumps(DEFAULT_AI_TRAINING),
}

DEFAULT_PRODUCTS = [
    {
        "id": "cadbury",
        "category": "chocolate",
        "line1": "Cadbury",
        "line2": "Dairy Milk",
        "full_name": "Cadbury Dairy Milk",
        "price": 80,
        "image_url": "",
        "weight": "150g Pack",
        "description": "Smooth & creamy milk chocolate crafted for everyday celebrations and gifting.",
    },
    {
        "id": "amul-choco",
        "category": "chocolate",
        "line1": "Amul",
        "line2": "Chocolate",
        "full_name": "Amul Dark Chocolate",
        "price": 110,
        "image_url": "",
        "weight": "150g Bar",
        "description": "Rich 55% dark cocoa bar made from finest roasted cocoa beans with velvety finish.",
    },
    {
        "id": "nestle",
        "category": "chocolate",
        "line1": "Nestlé",
        "line2": "Classic",
        "full_name": "Nestlé Classic",
        "price": 50,
        "image_url": "",
        "weight": "120g Bar",
        "description": "Classic melt-in-mouth milk chocolate bar loved across generations.",
    },
    {
        "id": "hersheys",
        "category": "chocolate",
        "line1": "Hershey's",
        "line2": "Chocolate",
        "full_name": "Hershey's Milk Chocolate",
        "price": 120,
        "image_url": "",
        "weight": "100g Bar",
        "description": "Signature creamy milk chocolate with rich caramelized cocoa notes.",
    },
    {
        "id": "meltora-ghee",
        "category": "ghee",
        "line1": "Meltora",
        "line2": "Desi Ghee",
        "full_name": "Meltora Desi Ghee",
        "price": 650,
        "image_url": "",
        "weight": "500ml Glass Jar",
        "description": "100% pure traditional Bilona cow desi ghee with rich golden aroma & granular texture.",
    },
    {
        "id": "patanjali-ghee",
        "category": "ghee",
        "line1": "Patanjali",
        "line2": "Desi Ghee",
        "full_name": "Patanjali Desi Ghee",
        "price": 610,
        "image_url": "",
        "weight": "500ml Jar",
        "description": "Pure cow desi ghee prepared for daily nutrition, cooking, and festive sweets.",
    },
    {
        "id": "amul-ghee",
        "category": "ghee",
        "line1": "Amul",
        "line2": "Pure Ghee",
        "full_name": "Amul Pure Ghee",
        "price": 620,
        "image_url": "",
        "weight": "500ml Tin",
        "description": "Trusted pure dairy ghee rich in natural aroma and golden richness.",
    },
    {
        "id": "gowardhan-ghee",
        "category": "ghee",
        "line1": "Gowardhan",
        "line2": "Desi Ghee",
        "full_name": "Gowardhan Desi Ghee",
        "price": 640,
        "image_url": "",
        "weight": "500ml Jar",
        "description": "Traditional cow milk ghee crafted for authentic home-style taste.",
    },
]

_client = None
_db_override = None


def set_db_override(db):
    """Allows tests or custom setups to inject a MongoDB database instance."""
    global _db_override
    _db_override = db


def get_mongo_client():
    global _client
    if _client is None:
        uri = _clean_env(
            os.environ.get("MONGODB_URI") or os.environ.get("MONGO_URI"),
            MONGO_URI,
        )
        _client = MongoClient(uri, serverSelectionTimeoutMS=8000)
    return _client


def get_db():
    if _db_override is not None:
        return _db_override
    db_name = _clean_env(os.environ.get("MONGO_DB_NAME"), MONGO_DB_NAME) or "meltora"
    return get_mongo_client()[db_name]


def ping_mongo():
    try:
        db = get_db()
        db.command("ping")
        return True, None
    except Exception as exc:
        return False, str(exc)


def init_db():
    """Creates indexes and seeds default settings & products in MongoDB if empty."""
    db = get_db()
    db.products.create_index("id", unique=True)
    db.orders.create_index("id", unique=True)
    db.settings.create_index("key", unique=True)

    for key, value in DEFAULT_SETTINGS.items():
        db.settings.update_one(
            {"key": key},
            {"$setOnInsert": {"key": key, "value": value}},
            upsert=True,
        )

    if db.products.count_documents({}) == 0:
        for idx, prod in enumerate(DEFAULT_PRODUCTS):
            doc = {**prod, "sort_order": idx}
            db.products.update_one({"id": doc["id"]}, {"$setOnInsert": doc}, upsert=True)

    db.counters.update_one(
        {"_id": "order_seq"},
        {"$setOnInsert": {"_id": "order_seq", "seq": 0}},
        upsert=True,
    )


def get_next_order_id(db=None):
    target = db if db is not None else get_db()
    res = target.counters.find_one_and_update(
        {"_id": "order_seq"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    return int(res["seq"])


def safe_init_db():
    try:
        init_db()
        return True
    except PyMongoError as exc:
        print(f" * [MeltOra] MongoDB not ready yet ({exc}). Set MONGO_URI in backend/.env")
        return False
    except Exception as exc:
        print(f" * [MeltOra] MongoDB init skipped ({exc}).")
        return False
