import os

from dotenv import load_dotenv

load_dotenv()

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
RATE_LIMIT_PER_WINDOW = int(os.getenv("RATE_LIMIT_PER_WINDOW", "5"))
RATE_LIMIT_WINDOW_SECONDS = 600
MAX_PDF_BYTES = 5 * 1024 * 1024
MAX_PROFILE_CHARS = 30_000
