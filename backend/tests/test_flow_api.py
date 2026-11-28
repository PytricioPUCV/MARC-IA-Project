"""Firma y llamadas del cliente de Flow.cl, sin tocar la API real."""

import hashlib
import hmac
from urllib.parse import parse_qs

import httpx
import pytest

import flow_api


@pytest.fixture
def credenciales(monkeypatch):
    monkeypatch.setattr(flow_api, "FLOW_API_KEY", "clave-falsa")
    monkeypatch.setattr(flow_api, "FLOW_SECRET_KEY", "secreto-falso")


def firma_esperada(texto):
    return hmac.new(b"secreto-falso", texto.encode(), hashlib.sha256).hexdigest()


def test_firma_ordena_las_llaves(credenciales):
    assert flow_api._sign_params({"b": 2, "a": "uno"}) == firma_esperada("aunob2")


async def test_crear_pago_sin_credenciales():
    with pytest.raises(ValueError):
        await flow_api.create_payment("1", "s", 1000, "a@b.cl", "r", "c")


async def test_consultar_pago_sin_credenciales():
    with pytest.raises(ValueError):
        await flow_api.get_payment_status("tok")


def simular_flow(monkeypatch, status=200):
    peticiones = []
    cliente_real = httpx.AsyncClient

    def handler(request):
        peticiones.append(request)
        return httpx.Response(status, json={"token": "tok"})

    monkeypatch.setattr(
        flow_api.httpx,
        "AsyncClient",
        lambda: cliente_real(transport=httpx.MockTransport(handler)),
    )
    return peticiones


async def test_crear_pago_envia_parametros_firmados(credenciales, monkeypatch):
    peticiones = simular_flow(monkeypatch)

    respuesta = await flow_api.create_payment(
        "orden-1", "Plan", 1000, "a@b.cl", "http://r", "http://c"
    )

    assert respuesta == {"token": "tok"}
    assert str(peticiones[0].url) == "http://flow.test/api/payment/create"
    enviados = {
        k: v[0] for k, v in parse_qs(peticiones[0].content.decode()).items()
    }
    firma = enviados.pop("s")
    assert firma == flow_api._sign_params(enviados)
    assert enviados["currency"] == "CLP"


async def test_error_http_de_flow_se_propaga(credenciales, monkeypatch):
    simular_flow(monkeypatch, status=400)
    with pytest.raises(httpx.HTTPStatusError):
        await flow_api.get_payment_status("tok")
