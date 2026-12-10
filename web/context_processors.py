import hashlib
from pathlib import Path

from django.conf import settings

STYLESHEETS = [
    "css/base/_tokens.css",
    "css/base/_reset.css",
    "css/base/_typography.css",
    "css/base/_layout.css",
    "css/base/_icons.css",
    "css/base/_intro.css",
    "css/components/_brand.css",
    "css/components/_button.css",
    "css/components/_badge.css",
    "css/components/_avatar.css",
    "css/components/_card.css",
    "css/components/_form.css",
    "css/components/_table.css",
    "css/components/_modal.css",
    "css/components/_toast.css",
    "css/components/_state.css",
    "css/components/_shell.css",
    "css/components/_topbar.css",
    "css/components/_tabbar.css",
    "css/components/_footer.css",
    "css/components/_sidebar.css",
    "css/components/_banner.css",
    "css/components/_showcase.css",
    "css/components/_pricing.css",
    "css/components/_news.css",
    "css/components/_trust-map.css",
    "css/components/_feedback.css",
    "css/pages/_home.css",
    "css/pages/_catalog.css",
    "css/pages/_detail.css",
    "css/pages/_auth.css",
    "css/pages/_profile.css",
    "css/pages/_premium.css",
    "css/base/_mobile.css",
]

_cached_version = None


def _compute_version():
    newest = 0.0
    for folder in ("css", "js", "site"):
        root = Path(settings.BASE_DIR) / "static" / folder
        if not root.exists():
            continue
        for path in root.rglob("*"):
            if path.is_file():
                newest = max(newest, path.stat().st_mtime)
    return hashlib.md5(str(newest).encode()).hexdigest()[:10]


def asset_version(request):
    global _cached_version

    if settings.DEBUG:
        version = _compute_version()
    else:
        if _cached_version is None:
            _cached_version = _compute_version()
        version = _cached_version

    return {
        "asset_version": version,
        "stylesheets": STYLESHEETS,
    }
