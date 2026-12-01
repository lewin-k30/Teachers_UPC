PUNTAJE_MINIMO = 1
PUNTAJE_MAXIMO = 10
MAX_ETIQUETAS = 3

# Frases que el estudiante puede elegir (opcional, máximo 3) para describir al docente.
# "tipo" solo sirve para darles un color distinto en la página.
ETIQUETAS = [
    {"texto": "Explica muy bien", "tipo": "positiva"},
    {"texto": "Es puntual", "tipo": "positiva"},
    {"texto": "Paciente", "tipo": "positiva"},
    {"texto": "Tolerante", "tipo": "positiva"},
    {"texto": "Califica justo", "tipo": "positiva"},
    {"texto": "Resuelve dudas", "tipo": "positiva"},
    {"texto": "Clases dinámicas", "tipo": "positiva"},
    {"texto": "Domina el tema", "tipo": "positiva"},
    {"texto": "Buen material de clase", "tipo": "positiva"},
    {"texto": "Responde rápido", "tipo": "positiva"},
    {"texto": "Se preocupa por sus alumnos", "tipo": "positiva"},
    {"texto": "Exigente pero justo", "tipo": "positiva"},
    {"texto": "Muy recomendado", "tipo": "positiva"},
    {"texto": "Llega tarde", "tipo": "negativa"},
    {"texto": "Califica duro", "tipo": "negativa"},
    {"texto": "Clases aburridas", "tipo": "negativa"},
    {"texto": "Deja mucha tarea", "tipo": "negativa"},
    {"texto": "Poco claro al explicar", "tipo": "negativa"},
    {"texto": "No responde mensajes", "tipo": "negativa"},
    {"texto": "Desorganizado", "tipo": "negativa"},
]
TEXTOS_ETIQUETAS = [e["texto"] for e in ETIQUETAS]


class Opinion:
    def __init__(self, id_opinion, estudiante_id, docente_id, comentario, puntaje,
                 sentimiento="SIN_ANALIZAR", confianza=0.0, curso="", etiquetas=None):
        self.id = str(id_opinion)
        self.estudiante_id = str(estudiante_id)
        self.docente_id = str(docente_id)
        self.comentario = comentario
        self.puntaje = int(puntaje)
        self.sentimiento = sentimiento or "SIN_ANALIZAR"
        self.confianza = float(confianza or 0.0)
        self.curso = (curso or "").strip()
        if isinstance(etiquetas, str):
            etiquetas = [e.strip() for e in etiquetas.split(";") if e.strip()]
        self.etiquetas = list(etiquetas or [])

    def to_dict(self):
        return {
            "id": self.id,
            "estudiante_id": self.estudiante_id,
            "docente_id": self.docente_id,
            "comentario": self.comentario,
            "puntaje": str(self.puntaje),
            "sentimiento": self.sentimiento,
            "confianza": f"{self.confianza:.2f}",
            "curso": self.curso,
            "etiquetas": ";".join(self.etiquetas),
        }

    @staticmethod
    def from_dict(datos):
        # .get() permite leer opiniones.csv antiguos que no tienen las columnas nuevas
        return Opinion(
            datos["id"],
            datos["estudiante_id"],
            datos["docente_id"],
            datos["comentario"],
            datos["puntaje"],
            datos.get("sentimiento") or "SIN_ANALIZAR",
            datos.get("confianza") or 0.0,
            datos.get("curso") or "",
            datos.get("etiquetas") or "",
        )
