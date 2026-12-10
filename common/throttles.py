import time

from rest_framework.throttling import AnonRateThrottle, SimpleRateThrottle, UserRateThrottle


class FixedWindowMixin:
    def allow_request(self, request, view):
        if self.rate is None:
            return True
        self.key = self.get_cache_key(request, view)
        if self.key is None:
            return True
        now = int(time.time())
        window = now // self.duration
        self.window_ends = (window + 1) * self.duration
        key = f"{self.key}:{window}"
        if self.cache.add(key, 1, self.duration + 5):
            return True
        try:
            count = self.cache.incr(key)
        except ValueError:
            self.cache.set(key, 1, self.duration + 5)
            return True
        return count <= self.num_requests

    def wait(self):
        return max(1, self.window_ends - int(time.time()))


class BurstUserThrottle(FixedWindowMixin, UserRateThrottle):
    scope = "burst_user"


class SustainedUserThrottle(FixedWindowMixin, UserRateThrottle):
    scope = "sustained_user"


class BurstAnonThrottle(FixedWindowMixin, AnonRateThrottle):
    scope = "burst_anon"


class SustainedAnonThrottle(FixedWindowMixin, AnonRateThrottle):
    scope = "sustained_anon"


class LoginThrottle(SimpleRateThrottle):

    scope = "login"

    def get_cache_key(self, request, view):
        username = request.data.get("username", "anonymous")
        ident = f"{self.get_ident(request)}:{username}"
        return self.cache_format % {"scope": self.scope, "ident": ident}


class ReservationCreateThrottle(UserRateThrottle):
    scope = "reservation_create"


class BusinessApplicationThrottle(UserRateThrottle):
    scope = "business_application"


class ReviewCreateThrottle(UserRateThrottle):
    scope = "review_create"


class FeedbackThrottle(UserRateThrottle):
    scope = "feedback"
