from django.contrib import admin
from django.utils.html import format_html
from blog.models import Category, Product

admin.site.register(Category)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    exclude = ("image",)
    readonly_fields = ("static_photo_preview",)

    @admin.display(description="Фото товара")
    def static_photo_preview(self, obj):
        url = obj.get_static_image_url()
        if not url:
            return f"Для товара «{obj.name}» фото не найдено"
        return format_html(
            '<img src="{}" style="max-height: 200px; border-radius: 8px;" />',
            url,
        )
