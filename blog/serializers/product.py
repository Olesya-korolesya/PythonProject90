from rest_framework import serializers
from blog.models import Category, Product
from .base import CategoryNestedSerializer


class ProductListSerializer(serializers.ModelSerializer):
    category = CategoryNestedSerializer(read_only=True)
    static_image = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "id",
            "name",
            "price",
            "in_stock",
            "is_popular",
            "sizes",
            "category",
            "static_image",
        )

    def get_static_image(self, obj):
        return obj.get_static_image_url()


class ProductDetailSerializer(serializers.ModelSerializer):
    category = CategoryNestedSerializer(read_only=True)
    static_image = serializers.SerializerMethodField()
    static_sound = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "id",
            "name",
            "description",
            "price",
            "in_stock",
            "is_popular",
            "sizes",
            "category",
            "created_at",
            "image",
            "static_image",
            "static_sound",
        )

    def get_static_image(self, obj):
        return obj.get_static_image_url()

    def get_static_sound(self, obj):
        return obj.get_static_sound_url()

class ProductWriteSerializer(serializers.ModelSerializer):
    name = serializers.CharField(
        required=True,
        allow_blank=False,
        error_messages={
            "required": "Название товара обязательно.",
            "blank": "Название товара не может быть пустым.",
        },
    )
    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.all())

    class Meta:
        model = Product
        fields = ("id", "name", "description", "price", "in_stock", "is_popular", "category")

    def validate_price(self, value):
        if value < 0:
            raise serializers.ValidationError("Цена товара не может быть отрицательной.")
        return value