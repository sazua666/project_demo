"""The public research dataset in database/, summarised. Open to everyone: it holds no user data."""

from functools import lru_cache

from fastapi import APIRouter

from ..database import ROOT
from ..services.research import summarise

router = APIRouter(prefix="/api/research")
DATASETS = ROOT / "database"


@lru_cache(maxsize=1)
def pcos_summary() -> dict:
    return summarise(DATASETS / "PCOS_data_without_infertility.csv", DATASETS / "PCOS_infertility.csv")


@router.get("/pcos-sample")
def pcos_sample():
    return pcos_summary()
