@echo off
start "Django Server" cmd /k "python manage.py runserver 8000"
start "FastAPI Microservice" cmd /k "uvicorn api:app --port 8001"
timeout /t 3
start http://127.0.0.1:8000
