from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel
import requests
import asyncio
from datetime import datetime
import json

# Initialize FastAPI app
app = FastAPI(
    title="Currency Converter",
    description="Real-time Currency Conversion API",
    version="1.0.0"
)

# Create templates directory
templates = Jinja2Templates(directory="templates")

# Simple cache storage
cache = {}

# Exchange Rate API (free tier)
EXCHANGE_RATE_API = "https://api.exchangerate-api.com/v4/latest/"

# Request model
class ConversionRequest(BaseModel):
    from_currency: str
    to_currency: str
    amount: float

# Response model
class ConversionResponse(BaseModel):
    converted_amount: float
    rate: float
    last_updated: str
    from_currency: str
    to_currency: str
    original_amount: float

async def get_exchange_rates(base_currency: str):
    """Get exchange rates with simple caching"""
    base_currency = base_currency.upper()
    cache_key = f"rates_{base_currency}"
    
    # Check cache (store for 10 minutes)
    if cache_key in cache:
        cached_data, timestamp = cache[cache_key]
        if (datetime.now() - timestamp).seconds < 600:  # 10 minutes
            return cached_data
    
    try:
        # Fetch from API
        url = f"{EXCHANGE_RATE_API}{base_currency}"
        response = await asyncio.to_thread(requests.get, url, timeout=5)
        response.raise_for_status()
        data = response.json()
        
        # Cache the result
        cache[cache_key] = (data, datetime.now())
        return data
        
    except requests.exceptions.RequestException as e:
        # If API fails, try to use cached data even if expired
        if cache_key in cache:
            return cache[cache_key][0]
        raise HTTPException(status_code=503, detail="Exchange rate service unavailable")

# Home page
@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    """Serve the main page"""
    return templates.TemplateResponse("index.html", {"request": request})

# Convert endpoint
@app.post("/convert", response_model=ConversionResponse)
async def convert_currency(request_data: ConversionRequest):
    """Convert currency"""
    try:
        # Get exchange rates
        data = await get_exchange_rates(request_data.from_currency)
        rates = data.get("rates", {})
        
        from_curr = request_data.from_currency.upper()
        to_curr = request_data.to_currency.upper()
        
        # Validate currencies
        if to_curr not in rates:
            # Get available currencies for error message
            available = list(rates.keys())[:5]
            raise HTTPException(
                status_code=400,
                detail=f"Currency '{to_curr}' not found. Available: {', '.join(available)}..."
            )
        
        # Calculate conversion
        rate = rates[to_curr]
        converted = request_data.amount * rate
        
        return ConversionResponse(
            converted_amount=round(converted, 2),
            rate=round(rate, 4),
            last_updated=data.get("date", "Unknown"),
            from_currency=from_curr,
            to_currency=to_curr,
            original_amount=request_data.amount
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Conversion error: {str(e)}")

# Health check
@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}

# Available currencies (simplified)
@app.get("/currencies")
async def get_currencies():
    """Get list of available currencies"""
    try:
        data = await get_exchange_rates("USD")
        currencies = list(data.get("rates", {}).keys())
        return {"currencies": sorted(currencies)}
    except:
        # Fallback to common currencies
        return {"currencies": ["USD", "EUR", "GBP", "JPY", "CAD", "AUD", "CHF", "CNY", "INR"]}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8000,
        log_level="info",
        access_log=True
    )