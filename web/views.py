from django.views.generic import TemplateView


class PageView(TemplateView):
    page_title = ""
    page_title_key = ""
    body_class = ""

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context["page_title"] = self.page_title
        context["page_title_key"] = self.page_title_key
        context["body_class"] = self.body_class
        return context


class HomeView(PageView):
    template_name = "pages/public/home.html"
    page_title = "Bosh sahifa"
    page_title_key = "nav.home"
    body_class = "page-home"


class RestaurantListView(PageView):
    template_name = "pages/public/restaurants.html"
    page_title = "Restoranlar"
    page_title_key = "nav.restaurants"
    body_class = "page-catalog"


class VenueListView(PageView):
    template_name = "pages/public/venues.html"
    page_title = "To'yxonalar"
    page_title_key = "nav.venues"
    body_class = "page-catalog"


class BusinessDetailView(PageView):
    template_name = "pages/public/detail.html"
    page_title = "Batafsil"
    page_title_key = "page.detail"
    body_class = "page-detail"


class ProfileView(PageView):
    template_name = "pages/public/profile.html"
    page_title = "Profilim"
    page_title_key = "nav.profile"
    body_class = "page-profile"


class MyBookingsView(PageView):
    template_name = "pages/public/bookings.html"
    page_title = "Bronlarim"
    page_title_key = "nav.bookings"
    body_class = "page-bookings"


class LoginView(PageView):
    template_name = "pages/auth/login.html"
    page_title = "Kirish"
    page_title_key = "nav.login"
    body_class = "page-auth"


class OwnerOverviewView(PageView):
    template_name = "pages/owner/overview.html"
    page_title = "Umumiy ko'rinish"
    page_title_key = "panel.overview"
    body_class = "page-dashboard"


class OwnerBookingsView(PageView):
    template_name = "pages/owner/bookings.html"
    page_title = "Bronlar"
    page_title_key = "panel.bookings"
    body_class = "page-dashboard"


class OwnerRoomsView(PageView):
    template_name = "pages/owner/rooms.html"
    page_title = "Xonalar"
    page_title_key = "panel.rooms"
    body_class = "page-dashboard"


class OwnerHallsView(PageView):
    template_name = "pages/owner/halls.html"
    page_title = "Zallar"
    page_title_key = "panel.halls"
    body_class = "page-dashboard"


class OwnerMenuView(PageView):
    template_name = "pages/owner/menu.html"
    page_title = "Menyu"
    page_title_key = "panel.menu"
    body_class = "page-dashboard"


class OwnerScheduleView(PageView):
    template_name = "pages/owner/schedule.html"
    page_title = "Bo'sh vaqtlar"
    page_title_key = "panel.schedule"
    body_class = "page-dashboard"


class OwnerReviewsView(PageView):
    template_name = "pages/owner/reviews.html"
    page_title = "Sharhlar"
    page_title_key = "panel.reviews"
    body_class = "page-dashboard"


class OwnerSubscriptionView(PageView):
    template_name = "pages/owner/subscription.html"
    page_title = "Obuna"
    page_title_key = "panel.subscription"
    body_class = "page-dashboard"


class OwnerSettingsView(PageView):
    template_name = "pages/owner/settings.html"
    page_title = "Sozlamalar"
    page_title_key = "panel.settings"
    body_class = "page-dashboard"


class AdminOverviewView(PageView):
    template_name = "pages/admin/overview.html"
    page_title = "Umumiy ko'rinish"
    page_title_key = "panel.overview"
    body_class = "page-dashboard"


class AdminApplicationsView(PageView):
    template_name = "pages/admin/applications.html"
    page_title = "Arizalar"
    page_title_key = "panel.applications"
    body_class = "page-dashboard"


class AdminUsersView(PageView):
    template_name = "pages/admin/users.html"
    page_title = "Foydalanuvchilar"
    page_title_key = "panel.users"
    body_class = "page-dashboard"


class AdminBusinessesView(PageView):
    template_name = "pages/admin/businesses.html"
    page_title = "Bizneslar"
    page_title_key = "panel.businesses"
    body_class = "page-dashboard"


class AdminSubscriptionsView(PageView):
    template_name = "pages/admin/subscriptions.html"
    page_title = "Obunalar"
    page_title_key = "panel.subscriptions"
    body_class = "page-dashboard"


class AdminReservationsView(PageView):
    template_name = "pages/admin/reservations.html"
    page_title = "Barcha bronlar"
    page_title_key = "panel.allBookings"
    body_class = "page-dashboard"


class AdminPaymentsView(PageView):
    template_name = "pages/admin/payments.html"
    page_title = "To'lovlar"
    page_title_key = "panel.payments"
    body_class = "page-dashboard"


class AdminContentView(PageView):
    template_name = "pages/admin/content.html"
    page_title = "Kontent"
    page_title_key = "panel.content"
    body_class = "page-dashboard"


class AdminSettingsView(PageView):
    template_name = "pages/admin/settings.html"
    page_title = "Platforma sozlamalari"
    page_title_key = "page.platformSettings"
    body_class = "page-dashboard"


class ManifestView(TemplateView):
    template_name = "pwa/manifest.webmanifest"
    content_type = "application/manifest+json"


class ServiceWorkerView(TemplateView):
    template_name = "pwa/sw.js"
    content_type = "application/javascript"

    def render_to_response(self, context, **response_kwargs):
        response = super().render_to_response(context, **response_kwargs)
        response["Cache-Control"] = "no-cache, no-store, must-revalidate"
        response["Service-Worker-Allowed"] = "/"
        return response


class OfflineView(PageView):
    template_name = "pages/public/offline.html"
    page_title = "Internet yo'q"
    page_title_key = "page.offline"
    body_class = "page-offline"
