from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import random, string, asyncio

app = FastAPI()

# Разрешаем запросы с вашего Django-домена
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- 1. ТОРГ ---
class BargainRequest(BaseModel):
    original_price: int
    offered_price: int


@app.post("/api/bargain")
async def bargain_with_seller(data: BargainRequest):
    if data.offered_price <= 0 or data.offered_price >= data.original_price:
        return {"status": "ok", "reply": "Цена и так честная, берите без сдачи!"}

    discount = (data.original_price - data.offered_price) / data.original_price * 100

    if discount <= 15:
        code = "SALE90_" + "".join(random.choices(string.ascii_uppercase + string.digits, k=4))
        return {
            "status": "accepted",
            "reply": f"Ладно, как для своих! Скину {int(discount)}%. Твой промокод: {code}",
            "promo_code": code,
            "new_price": data.offered_price
        }
    elif discount <= 25:
        # Уговорить продавца на среднюю скидку
        if random.random() < 0.3:
            code = "LUCKY98_" + "".join(random.choices(string.digits, k=4))
            return {
                "status": "accepted",
                "reply": f"Уговорили! Забирайте по коду {code}.",
                "promo_code": code,
                "new_price": data.offered_price
            }
        return {"status": "rejected", "reply": "Не могу, в минус уйду. Накиньте хотя бы пару соток!"}
    else:
        return {"status": "rejected", "reply": "Вы что? Мы сами на закупке дороже брали!"}


# --- 2. ЖИВОЙ СЧЕТЧИК И БЕГУЩАЯ СТРОКА ---
active_connections: list[WebSocket] = []
total_hits = 199842

# Фейковые или реальные события для бегущей строки
ticker_events = [
    "🔥 Только что: Дмитрий из Тольятти урвал Костюм спортивный с лампасами black!",
    "📼 Елена из Самары заказала Футболка женская Titanic!",
    "⚡ Михаил поторговался и сбил 10% на Футболка мужская Forever!",
    "💾 На склад завезли свежую партию костюмов с лампасами!"
]


@app.websocket("/ws/retro-live")
async def websocket_endpoint(websocket: WebSocket):
    global total_hits
    await websocket.accept()
    active_connections.append(websocket)
    total_hits += 1
    try:
        while True:
            await websocket.send_json({
                "online": len(active_connections),
                "hits": total_hits,
                "ticker": random.choice(ticker_events)
            })
            await asyncio.sleep(8)
    except WebSocketDisconnect:
        active_connections.remove(websocket)