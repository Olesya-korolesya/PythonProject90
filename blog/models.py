from django.db import models
from django.templatetags.static import static

class Category(models.Model):
    name = models.CharField(max_length=255, verbose_name="Название")
    slug = models.SlugField(unique=True, verbose_name="URL-адрес")

    def __str__(self):
        return self.name

class Product(models.Model):
    name = models.CharField(max_length=255, verbose_name="Название товара")
    description = models.TextField(blank=True, verbose_name="Описание товара")
    price = models.DecimalField(max_digits=10, decimal_places=2, verbose_name="Цена товара")
    in_stock = models.BooleanField(default=True, verbose_name="В наличии")
    is_popular = models.BooleanField(default=False, verbose_name="Востребованный товар")
    sizes = models.CharField(
        max_length=100,
        default="S, M, L, XL, XXL",
        blank=True,
        verbose_name="Размеры (через запятую)",
    )
    category = models.ForeignKey(
        Category,
        on_delete=models.CASCADE,
        related_name="products",
        verbose_name="Категория",
    )
    image = models.ImageField(upload_to="products/", blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def get_static_sound_url(self):
        if not self.name:
            return None

        sounds = {
            "костюм спортивный с лампасами pink": "sounds/Эйс оф Бейс - All That She Wants.mp3",
            "костюм спортивный с лампасами blue": "sounds/Корона - Rhythm Of The NIGHТ.mp3",
            "костюм спортивный с лампасами turquoise": "sounds/Fun factory - Don't go away.mp3",
            "костюм спортивный с лампасами red": "sounds/Captain Jack - Captain Jack.mp3",
            "костюм спортивный с лампасами green": "sounds/Culture Beat - Mr. Vain.mp3",
            "костюм спортивный с лампасами black": "sounds/E-Type - Russian Lullaby.mp3",
            "футболка женская design": "sounds/Aqua - Barbie Girl.mp3",
            "футболка женская titanic": "sounds/Los Del Rio - Macarena.mp3",
            "футболка женская девочка": "sounds/Spice Girls - Wannabe.mp3",
            "футболка мужская design": "sounds/Dr. Alban - Its My Life.mp3",
            "футболка мужская forever": "sounds/Sash - Ecuador.mp3",
            "футболка мужская дискотека": "sounds/Haddaway - What Is Love.mp3",
        }

        path = sounds.get(self.name.strip().lower())
        if path:
            return static(path)
        return None

    def __str__(self):
        return self.name

    def get_static_image_url(self):
        if not self.name:
            return None

        photos = {
            "костюм спортивный с лампасами pink": "images/90-ezh (pink).webp",
            "костюм спортивный с лампасами blue": "images/90-ezh (blue).jpg",
            "костюм спортивный с лампасами turquoise": "images/90-ezh (turquoise).jpg",
            "костюм спортивный с лампасами red": "images/90-ezh (red).webp",
            "костюм спортивный с лампасами green": "images/90-ezh (green).jpg",
            "костюм спортивный с лампасами black": "images/90-ezh (black).webp",
            "футболка женская design": "images/футболка женская design.jpeg",
            "футболка женская titanic": "images/футболка женская titanic.jpg",
            "футболка женская девочка": "images/футболка женская девочка.jpg",
            "футболка мужская design": "images/футболка мужская design.jpeg",
            "футболка мужская forever": "images/футболка мужская forever.webp",
            "футболка мужская дискотека": "images/футболка мужская дискотека.jpg",
        }

        path = photos.get(self.name.strip().lower())
        if path:
            return static(path)
        return None