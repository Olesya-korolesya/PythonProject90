import io
import json
from datetime import datetime
from django.http import HttpResponse
from django.views.decorators.csrf import csrf_exempt
from PIL import Image, ImageDraw, ImageFont

from django.shortcuts import get_object_or_404, render
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.generics import ListAPIView
from blog.serializers import CategoryNestedSerializer

from rest_framework import filters

from blog.filters import ProductFilter
from blog.models import Category, Product
from blog.pagination import StandardResultsSetPagination
from blog.permissions import IsAdminOrReadOnly
from blog.serializers import (
    ProductDetailSerializer,
    ProductListSerializer,
    ProductWriteSerializer,
)

class CategoryListAPIView(ListAPIView):
    queryset = Category.objects.all().order_by("name")
    serializer_class = CategoryNestedSerializer
    permission_classes = (AllowAny,)
    pagination_class = None


def catalog_view(request):
    return render(request, 'blog/index.html')


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.select_related("category").all().order_by("-created_at")
    pagination_class = StandardResultsSetPagination
    filter_backends = (DjangoFilterBackend, filters.SearchFilter)
    filterset_class = ProductFilter
    search_fields = ["name", "description"]
    permission_classes = (IsAdminOrReadOnly,)
    http_method_names = ["get", "post", "put", "patch", "delete", "head", "options"]

    def get_serializer_class(self):
        if self.action in ("list", "popular"):
            return ProductListSerializer
        if self.action == "retrieve":
            return ProductDetailSerializer
        return ProductWriteSerializer

    @extend_schema(
        summary="Получить популярные товары",
        responses={200: ProductListSerializer(many=True)},
    )
    @action(detail=False, methods=["get"], url_path="popular")
    def popular(self, request):
        popular_products = self.filter_queryset(
            self.get_queryset().filter(is_popular=True)
        )
        page = self.paginate_queryset(popular_products)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)

        serializer = self.get_serializer(popular_products, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

class ProductsByCategoryAPIView(APIView):
    permission_classes = (AllowAny,)

    @extend_schema(
        summary="Список товаров по ID категории",
        parameters=[
            OpenApiParameter(name="page", type=int, description="Номер страницы"),
            OpenApiParameter(name="page_size", type=int, description="Размер страницы"),
        ],
        responses={200: ProductListSerializer(many=True)},
    )
    def get(self, request, category_id):
        category = get_object_or_404(Category, pk=category_id)
        products = (
            Product.objects.select_related("category")
            .filter(category=category)
            .order_by("-created_at")
        )

        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(products, request)
        if page is not None:
            serializer = ProductListSerializer(page, many=True)
            return paginator.get_paginated_response(serializer.data)

        serializer = ProductListSerializer(products, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

@csrf_exempt
def retro_receipt(request):
    items = []
    discount = 0

    if request.method == "POST":
        try:
            payload = json.loads(request.body)
            items = payload.get("items", [])
            discount = int(payload.get("discount", 0))
        except (json.JSONDecodeError, ValueError):
            pass

    # Если корзина пустая, то печатается нулевой чек
    if not items:
        items = [{"name": "Воздух рынка 90-х", "price": 0, "qty": 1}]

    total = sum(int(item.get("price", 0)) * int(item.get("qty", 1)) for item in items)
    final_total = max(0, total - discount)

    # Высота чека под количество позиций
    height = 350 + len(items) * 48

    # Устаревшая кассовая лента
    img = Image.new("RGB", (420, height), color=(244, 240, 225))
    draw = ImageDraw.Draw(img)

    # Поддержка кириллицы
    font = None
    for font_path in [
        "C:/Windows/Fonts/cour.ttf",
        "C:/Windows/Fonts/consola.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    ]:
        try:
            font = ImageFont.truetype(font_path, 14)
            break
        except IOError:
            continue
    if font is None:
        font = ImageFont.load_default()

    # Эффект матричного принтера
    for x in range(0, 420, 4):
        for y in range(0, height, 4):
            if (x + y) % 12 == 0:
                draw.point((x, y), fill=(220, 215, 200))

    lines = [
        "==============================================",
        "         ООО 'РЕТРО 90-х ВОЛНА'           ",
        "         КАССОВЫЙ ЧЕК № 000912                ",
        f"         ДАТА: {datetime.now().strftime('%d.%m')}.2027 {datetime.now().strftime('%H:%M')}           ",
        "==============================================",
    ]

    for idx, item in enumerate(items, 1):
        name = str(item.get("name", "Товар"))[:28]
        qty = int(item.get("qty", 1))
        price = int(item.get("price", 0))
        subtotal = price * qty

        lines.append(f"{idx}. {name}")
        detail_str = f"   {qty} шт. x {price} Р"
        dots = "." * max(2, 34 - len(detail_str) - len(str(subtotal)))
        lines.append(f"{detail_str} {dots} {subtotal} Р")

    lines.append("----------------------------------------------")
    if discount > 0:
        lines.append(f"СКИДКА ЗА ТОРГ: .......... -{discount} Р")
    lines.append(f"ИТОГО К ОПЛАТЕ: .................. {final_total} Р")
    lines.append("----------------------------------------------")
    lines.append("       ГАРАНТИЯ ДО ВЫХОДА С МАГАЗИНА!            ")
    lines.append("       СПАСИБО ЗА ПОКУПКУ!                       ")
    lines.append("==============================================")

    y = 20
    for line in lines:
        draw.text((16, y), line, fill=(35, 35, 40), font=font)
        y += 23

    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    return HttpResponse(buffer.getvalue(), content_type="image/png")
