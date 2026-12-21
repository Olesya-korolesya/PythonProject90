from django.urls import include, path
from rest_framework.routers import DefaultRouter
from django.views.generic import TemplateView
from blog.views import CategoryListAPIView, ProductsByCategoryAPIView, ProductViewSet, retro_receipt

from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)

router = DefaultRouter()
router.register(r"blog", ProductViewSet, basename="product")

urlpatterns = [
    path("", include(router.urls)),
    path("categories/", CategoryListAPIView.as_view(), name="category-list"),
    path(
        "categories/<int:category_id>/products/",
        ProductsByCategoryAPIView.as_view(),
        name="products-by-category",
    ),
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
    path("docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    path("catalog/", TemplateView.as_view(template_name="index.html"), name="catalog"),
    path("retro-receipt/", retro_receipt, name="retro_receipt"),
]








