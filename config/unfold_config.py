from django.templatetags.static import static


def logo(request):
    return {"light": static("images/joyband-logo.svg"), "dark": static("images/joyband-logo-white.svg")}


def icon(request):
    return {"light": static("images/joyband-mark.svg"), "dark": static("images/joyband-mark-white.svg")}


def favicons(request):
    return [{"rel": "icon", "sizes": "any", "type": "image/svg+xml", "href": static("images/joyband-app-icon.svg")}]


UNFOLD = {
    "SITE_TITLE": "Joyband Admin",
    "SITE_HEADER": "Joyband",
    "SITE_SUBHEADER": "Joyband boshqaruv paneli",
    "SITE_URL": "/",
    "SITE_LOGO": logo,
    "SITE_ICON": icon,
    "SITE_FAVICONS": favicons,
    "BORDER_RADIUS": "12px",
    "THEME": "light",
    "COLORS": {
        "base": {
            "50": "oklch(98.4% .005 84.6)",
            "100": "oklch(97.1% .009 84.6)",
            "200": "oklch(92.6% .012 84.6)",
            "300": "oklch(86.8% .014 84.6)",
            "400": "oklch(70.5% .016 84.6)",
            "500": "oklch(55% .016 84.6)",
            "600": "oklch(44.5% .015 84.6)",
            "700": "oklch(37.2% .014 84.6)",
            "800": "oklch(27.8% .012 84.6)",
            "900": "oklch(21% .01 84.6)",
            "950": "oklch(14% .008 84.6)",
        },
        "primary": {
            "50": "oklch(97.4% .015 170.6)",
            "100": "oklch(93.8% .032 170.6)",
            "200": "oklch(87.5% .058 170.6)",
            "300": "oklch(78% .08 170.6)",
            "400": "oklch(65% .09 170.6)",
            "500": "oklch(52% .08 170.6)",
            "600": "oklch(31.7% .055 170.6)",
            "700": "oklch(27.5% .048 170.6)",
            "800": "oklch(23.5% .041 170.6)",
            "900": "oklch(19.5% .034 170.6)",
            "950": "oklch(14.5% .026 170.6)",
        },
    },
    "STYLES": [lambda request: static("css/joyband-admin.css")],
    "SIDEBAR": {
        "show_search": True,
        "show_all_applications": False,
        "navigation": [
            {
                "title": "Asosiy",
                "separator": True,
                "items": [
                    {"title": "Bosh sahifa", "icon": "space_dashboard", "link": "/admin/"},
                ],
            },
            {
                "title": "Foydalanuvchilar",
                "separator": True,
                "collapsible": False,
                "items": [
                    {"title": "Foydalanuvchilar", "icon": "group", "link": "/admin/account/user/"},
                ],
            },
            {
                "title": "Bizneslar",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Biznes arizalari", "icon": "assignment", "link": "/admin/businesses/businessapplication/"},
                    {"title": "Bizneslar", "icon": "storefront", "link": "/admin/businesses/business/"},
                    {"title": "Xonalar", "icon": "meeting_room", "link": "/admin/businesses/room/"},
                    {"title": "Zallar", "icon": "celebration", "link": "/admin/businesses/hall/"},
                    {"title": "Taom paketi narxlari", "icon": "sell", "link": "/admin/businesses/venuepricing/"},
                    {"title": "Rasm galereyasi", "icon": "collections", "link": "/admin/businesses/businessphoto/"},
                ],
            },
            {
                "title": "Katalog",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Restoran menyusi", "icon": "restaurant_menu", "link": "/admin/catalog/restaurantmenuitem/"},
                    {"title": "To'yxona menyusi", "icon": "restaurant", "link": "/admin/catalog/venuemenuitem/"},
                ],
            },
            {
                "title": "Bronlar",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Bo'sh vaqtlar", "icon": "event_available", "link": "/admin/reservations/availability/"},
                    {"title": "Bronlar", "icon": "event", "link": "/admin/reservations/reservation/"},
                ],
            },
            {
                "title": "Sharhlar",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Sharhlar", "icon": "rate_review", "link": "/admin/reviews/review/"},
                    {"title": "Sharh rasmlari", "icon": "photo_library", "link": "/admin/reviews/reviewphoto/"},
                ],
            },
            {
                "title": "Obunalar",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Tarif rejalari", "icon": "workspace_premium", "link": "/admin/subscriptions/subscriptionplan/"},
                    {"title": "Obunalar", "icon": "subscriptions", "link": "/admin/subscriptions/subscription/"},
                    {"title": "Uzaytirish arizalari", "icon": "pending_actions", "link": "/admin/subscriptions/subscriptionrequest/"},
                    {"title": "To'lov jurnali", "icon": "receipt_long", "link": "/admin/subscriptions/paymentlog/"},
                ],
            },
            {
                "title": "Kontent",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Bannerlar", "icon": "campaign", "link": "/admin/content/banner/"},
                    {"title": "Yangiliklar", "icon": "newspaper", "link": "/admin/content/news/"},
                ],
            },
            {
                "title": "Sozlamalar",
                "separator": True,
                "collapsible": True,
                "items": [
                    {"title": "Platforma sozlamalari", "icon": "settings", "link": "/admin/common/platformsettings/"},
                    {"title": "Takliflar", "icon": "feedback", "link": "/admin/common/feedback/"},
                    {"title": "Bildirishnomalar", "icon": "notifications", "link": "/admin/notifications/notification/"},
                ],
            },
        ],
    },
}
