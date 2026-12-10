from django.urls import path
from django.views.generic import RedirectView

from businesses.models import Business
from web import site_views, views

app_name = "web"

urlpatterns = [
    path("manifest.webmanifest", views.ManifestView.as_view(), name="manifest"),
    path("sw.js", views.ServiceWorkerView.as_view(), name="service-worker"),
    path("oflayn/", views.OfflineView.as_view(), name="offline"),
    path("", site_views.SiteHomeView.as_view(), name="home"),
    path("restoranlar/", site_views.SiteCatalogView.as_view(business_type=Business.TYPE_RESTAURANT), name="restaurants"),
    path("toyxonalar/", site_views.SiteCatalogView.as_view(business_type=Business.TYPE_VENUE), name="venues"),
    path("biznes/<uuid:pk>/", site_views.SiteBusinessView.as_view(), name="business-detail"),
    path("biznes/<uuid:pk>/bron/", site_views.SiteBookingView.as_view(), name="booking"),
    path("bron/<uuid:pk>/", site_views.SiteBookingDoneView.as_view(), name="booking-done"),
    path("biznes-uchun/", site_views.SiteForBusinessView.as_view(), name="for-business"),
    path("profil/", views.ProfileView.as_view(), name="profile"),
    path(
        "biznes-ochish/",
        RedirectView.as_view(url="/profil/?tab=premium", permanent=True),
        name="open-business-legacy",
    ),
    path("bronlarim/", site_views.SiteMyBookingsView.as_view(), name="my-bookings"),
    path("kirish/", site_views.SiteLoginView.as_view(), name="login"),
    path("maxfiylik/", site_views.LegalView.as_view(template_name="site/legal/privacy.html", page_title="Maxfiylik siyosati"), name="privacy"),
    path("shartlar/", site_views.LegalView.as_view(template_name="site/legal/terms.html", page_title="Foydalanish shartlari"), name="terms"),
    path(
        "royxat/",
        RedirectView.as_view(url="/kirish/", permanent=True),
        name="register",
    ),
    path(
        "tasdiqlash/",
        RedirectView.as_view(url="/kirish/", permanent=True),
        name="verify",
    ),
    path("panel/", views.OwnerOverviewView.as_view(), name="owner-overview"),
    path("panel/bronlar/", views.OwnerBookingsView.as_view(), name="owner-bookings"),
    path("panel/xonalar/", views.OwnerRoomsView.as_view(), name="owner-rooms"),
    path("panel/zallar/", views.OwnerHallsView.as_view(), name="owner-halls"),
    path("panel/menyu/", views.OwnerMenuView.as_view(), name="owner-menu"),
    path("panel/jadval/", views.OwnerScheduleView.as_view(), name="owner-schedule"),
    path("panel/sharhlar/", views.OwnerReviewsView.as_view(), name="owner-reviews"),
    path("panel/obuna/", views.OwnerSubscriptionView.as_view(), name="owner-subscription"),
    path("panel/sozlamalar/", views.OwnerSettingsView.as_view(), name="owner-settings"),
    path("boshqaruv/", views.AdminOverviewView.as_view(), name="admin-overview"),
    path("boshqaruv/arizalar/", views.AdminApplicationsView.as_view(), name="admin-applications"),
    path("boshqaruv/foydalanuvchilar/", views.AdminUsersView.as_view(), name="admin-users"),
    path("boshqaruv/bizneslar/", views.AdminBusinessesView.as_view(), name="admin-businesses"),
    path("boshqaruv/obunalar/", views.AdminSubscriptionsView.as_view(), name="admin-subscriptions"),
    path("boshqaruv/bronlar/", views.AdminReservationsView.as_view(), name="admin-reservations"),
    path("boshqaruv/tolovlar/", views.AdminPaymentsView.as_view(), name="admin-payments"),
    path("boshqaruv/kontent/", views.AdminContentView.as_view(), name="admin-content"),
    path("boshqaruv/sozlamalar/", views.AdminSettingsView.as_view(), name="admin-settings"),
]
