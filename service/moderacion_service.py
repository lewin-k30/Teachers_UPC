"""Validación de opiniones: bloquea groserías, insultos, contenido sexual y amenazas.

Funciona en dos capas:
1. Filtro de palabras (siempre activo, sin internet). Reconoce variantes con tildes,
   mayúsculas, letras repetidas ("puuuta"), números en lugar de letras ("m13rd4")
   y letras separadas ("p u t a", "p.u.t.a").
2. Revisión con Gemini (opcional): si hay GEMINI_API_KEY, la IA revisa lo que pasó el
   filtro. Si Gemini no responde, la opinión se decide solo con el filtro.
   Se desactiva con MODERACION_IA=no en el .env.
"""
import json
import os
import re
import unicodedata

MENSAJE_RECHAZO = ("Tu opinión no se publicó porque contiene lenguaje inapropiado "
                   "(groserías, insultos, contenido sexual o amenazas). "
                   "Puedes redactarla de nuevo de forma respetuosa.")

# Palabras que se bloquean solo si aparecen completas (para no confundir "computadora" con otra).
PALABRAS_EXACTAS = {
    # groserías e insultos
    "puta", "putas", "puto", "putos", "putamadre", "putazo", "mierda", "mierdas", "mrd",
    "carajo", "carajos", "cojudo", "cojuda", "cojudos", "cojudas", "cojudez",
    "huevon", "huevona", "huevones", "webon", "webona", "webones", "weon", "weona", "wn",
    "huevada", "huevadas", "webada", "webadas", "wevada",
    "gil", "giles", "gila", "baboso", "babosa", "mongol", "mongolo", "subnormal",
    "perra", "perras", "zorra", "zorras", "cabro", "cabros", "marica", "maricas",
    "chucha", "conchatumadre", "conchasumadre", "conchatumare", "conchesumare",
    "ctm", "ptm", "csm", "hdp", "hdpm", "ctmr", "ptmr", "hijueputa", "hijodeputa",
    "joder", "jodido", "jodida", "jodete", "coño", "cono",
    "culo", "culos", "culero", "culera", "cagar", "cagada", "cagado", "cagon", "cagona",
    "verga", "vergas", "pinga", "pingas", "pija", "pendejada",
    # contenido sexual o íntimo
    "sexo", "sexual", "sexy", "teta", "tetas", "calato", "calata", "calatos",
    "cachar", "cacharte", "cachamos", "cachando", "follar", "follando", "violar",
    "violacion", "violador", "mamada", "mamon", "mamar", "chupala", "chupame", "chupamela",
    "nalgas", "pene", "vagina", "nudes", "packs",
    # inglés
    "shit", "bitch", "dick", "pussy", "asshole", "sex",
}

# Raíces: se bloquea cualquier palabra que empiece así (imbécil, imbéciles, etc.).
RAICES = (
    "putamadr", "hijodeput", "conchatu", "conchasu", "conchud", "malparid", "gonorre",
    "mierd", "cojud", "huevon", "webon", "imbecil", "idiot", "estupid", "pendej",
    "cabron", "maricon", "retrasad", "tarad", "pajer", "porno", "desnud", "orgasm",
    "fuck", "motherf",
)

# Frases ofensivas aunque cada palabra sola sea normal.
FRASES = [
    r"\b(es|eres|son|sos)\s+(un|una|unos|unas)\s+(inutil|basura|asco|animal|burro|burra|bestia|"
    r"payaso|payasa|ignorante|porqueria|rata|cerdo|cerda|cerdos)\b",
    r"\bmuerete\b", r"\bojala\s+(se|te)\s+muera", r"\bque\s+se\s+(muera|joda|pudra)\b",
    r"\b(te|lo|la|los)\s+voy\s+a\s+(matar|pegar|golpear|reventar)\b",
    r"\b(hijo|hija)\s+de\s+(su\s+)?(madre|perra)\b",
]

SUSTITUCIONES = str.maketrans({"0": "o", "1": "i", "3": "e", "4": "a", "5": "s",
                               "7": "t", "@": "a", "$": "s", "8": "b"})


def normalizar(texto):
    """minúsculas, sin tildes (pero conserva la ñ) y números convertidos en letras."""
    texto = (texto or "").lower().replace("ñ", "\x00")
    texto = unicodedata.normalize("NFD", texto)
    texto = "".join(c for c in texto if unicodedata.category(c) != "Mn")
    return texto.replace("\x00", "ñ").translate(SUSTITUCIONES)


def _sin_repetidas(palabra):
    return re.sub(r"(.)\1+", r"\1", palabra)


def _palabras(texto):
    """Palabras del texto, juntando letras sueltas separadas: 'p u t a' -> 'puta'."""
    palabras = re.findall(r"[a-zñ]+", texto)
    sueltas = re.findall(r"(?<![a-zñ])(?:[a-zñ][\s.\-_*,]+){2,}[a-zñ](?![a-zñ])", texto)
    return palabras + [re.sub(r"[^a-zñ]", "", s) for s in sueltas]


def _es_mala(palabra):
    variantes = {palabra, _sin_repetidas(palabra)}
    for v in variantes:
        if v in PALABRAS_EXACTAS or v.startswith(RAICES):
            return True
    return False


class ModeracionService:
    def __init__(self, agente=None):
        self.agente = agente

    def detectar(self, texto):
        """Devuelve la palabra o frase indebida encontrada por el filtro, o None."""
        n = normalizar(texto)
        for palabra in _palabras(n):
            if _es_mala(palabra):
                return palabra
        plano = re.sub(r"\s+", " ", re.sub(r"[^a-zñ ]", " ", n))
        for patron in FRASES:
            encontrado = re.search(patron, plano)
            if encontrado:
                return encontrado.group(0)
        return None

    def es_apropiado(self, texto):
        """Solo el filtro de palabras (rápido). Se usa para ocultar opiniones ya guardadas."""
        return self.detectar(texto) is None

    def revisar(self, *textos):
        """(True, "") si se puede publicar; (False, mensaje) si debe rechazarse."""
        for texto in textos:
            if self.detectar(texto):
                return False, MENSAJE_RECHAZO
        if self._usar_ia():
            veredicto = self.agente.moderar_con_ia(" | ".join(t for t in textos if t))
            if veredicto is False:
                return False, MENSAJE_RECHAZO
        return True, ""

    def _usar_ia(self):
        return (self.agente is not None and bool(os.getenv("GEMINI_API_KEY"))
                and os.getenv("MODERACION_IA", "auto").strip().lower() not in ("no", "0", "false"))


def respuesta_json_moderacion(texto):
    """Lee {"apropiado": true|false} de la respuesta de Gemini; None si no se entiende."""
    try:
        datos = json.loads(texto)
        valor = datos.get("apropiado")
        return valor if isinstance(valor, bool) else None
    except (ValueError, AttributeError):
        return None
