from decimal import Decimal
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from blog.models import Category, Product

User = get_user_model()

class ProductAPITests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            username="admin", password="password123"
        )
        self.user = User.objects.create_user(
            username="user", password="password123"
        )

        # Актуальные категории одежды
        self.cat_outerwear = Category.objects.create(
            name="Костюмы спортивные", slug="tracksuits"
        )
        self.cat_tshirts = Category.objects.create(
            name="Футболки", slug="t-shirts"
        )

        # Товары одежды (сохраняем в self только первый, остальные просто создаем)
        self.p1 = Product.objects.create(
            name="Костюм спортивный",
            description="Костюм спортивный с лампасами",
            price=Decimal("5500.00"),
            sizes=["M", "L", "XL"],
            in_stock=True,
            is_popular=True,
            category=self.cat_outerwear,
        )
        Product.objects.create(
            name="Футболка Design",
            description="Футболка мужская",
            price=Decimal("1800.00"),
            sizes=["L"],
            in_stock=False,
            is_popular=False,
            category=self.cat_outerwear,
        )
        Product.objects.create(
            name="Футболка Tinanic",
            description="Хлопок 100%, принт спереди",
            price=Decimal("2000.00"),
            sizes=["S", "M", "L"],
            in_stock=True,
            is_popular=True,
            category=self.cat_tshirts,
        )

        self.list_url = reverse("product-list")

    def test_list_and_detail_serializers(self):
        list_res = self.client.get(self.list_url)
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertIn("results", list_res.data)

        first_item = list_res.data["results"][0]
        self.assertNotIn("description", first_item)
        self.assertIn("sizes", first_item)  # проверяем, что размеры отдаются в списке

        detail_url = reverse("product-detail", args=[self.p1.id])
        detail_res = self.client.get(detail_url)
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertIn("description", detail_res.data)
        self.assertIn("created_at", detail_res.data)

    def test_filtering_by_price_and_stock(self):
        res = self.client.get(
            self.list_url, {"min_price": 1000, "max_price": 3000, "in_stock": "true"}
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["count"], 1)
        self.assertEqual(res.data["results"][0]["name"], "Футболка Titanic")

    def test_popular_products_action(self):
        popular_url = reverse("product-popular")
        res = self.client.get(popular_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["count"], 2)

    def test_products_by_category_apiview(self):
        url = reverse("products-by-category", args=[self.cat_outerwear.id])
        res = self.client.get(url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["count"], 2)

    def test_permissions_on_create(self):
        payload = {
            "name": "Футболка женская Девочка",
            "price": "2100.00",
            "sizes": ["M", "L"],
            "category": self.cat_outerwear.id,
        }

        res = self.client.post(self.list_url, payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.user)
        res = self.client.post(self.list_url, payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        res = self.client.post(self.list_url, payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)

    def test_validation_rules(self):
        self.client.force_authenticate(user=self.admin)

        res_neg_price = self.client.post(
            self.list_url,
            {"name": "Кепка USA", "price": "-10.00", "category": self.cat_tshirts.id},
        )
        self.assertEqual(res_neg_price.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("price", res_neg_price.data)

        res_no_name = self.client.post(
            self.list_url,
            {"name": "", "price": "100.00", "category": self.cat_tshirts.id},
        )
        self.assertEqual(res_no_name.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("name", res_no_name.data)
