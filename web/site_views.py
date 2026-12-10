from django.shortcuts import get_object_or_404
from django.views.generic import TemplateView

from businesses.models import Business


class SitePageView(TemplateView):
    template_name = "site/layout.html"
    frame = ""
    mobile_frame = ""
    page_title = ""
    page_name = ""
    page_script = ""

    def get_frames(self):
        return self.frame, self.mobile_frame

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        frame, mobile = self.get_frames()
        context["desktop_frame"] = f"site/frames/{frame}.html"
        context["mobile_frame"] = f"site/frames/{mobile}.html" if mobile else ""
        context["page_title"] = self.page_title
        context["page_name"] = self.page_name or frame
        context["page_script"] = self.page_script
        return context


class SiteHomeView(SitePageView):
    frame = "home"
    mobile_frame = "m_home"
    page_title = "Bosh sahifa"
    page_script = "site/pages/home.js"


class SiteCatalogView(SitePageView):
    frame = "catalog"
    page_script = "site/pages/catalog.js"
    business_type = Business.TYPE_RESTAURANT

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context["page_title"] = "To'yxonalar" if self.business_type == Business.TYPE_VENUE else "Restoranlar"
        return context


class SiteBusinessView(SitePageView):
    page_script = "site/pages/detail.js"

    def get_frames(self):
        business = get_object_or_404(Business, pk=self.kwargs["pk"])
        self.page_title = business.name
        if business.business_type == Business.TYPE_VENUE:
            self.page_script = "site/pages/venue.js"
            return "venue", ""
        return "restaurant", "m_detail"


class SiteBookingView(SitePageView):
    frame = "booking"
    page_title = "Bronni tasdiqlash"
    page_script = "site/pages/booking.js"


class SiteBookingDoneView(SitePageView):
    frame = "booking_done"
    mobile_frame = "m_ticket"
    page_title = "Bron tasdiqlandi"
    page_script = "site/pages/booking_done.js"


class SiteMyBookingsView(SitePageView):
    frame = "my_bookings"
    page_title = "Mening bronlarim"
    page_script = "site/pages/my_bookings.js"


class SiteForBusinessView(SitePageView):
    frame = "business"
    page_title = "Biznes uchun"
    page_script = "site/pages/business.js"


class SiteLoginView(SitePageView):
    frame = "login"
    page_title = "Kirish"
    page_script = "site/pages/login.js"


class LegalView(TemplateView):
    page_title = ""

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context["page_title"] = self.page_title
        return context
