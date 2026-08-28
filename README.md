# Neurobiología de las enfermedades psiquiátricas

Este es un proyecto educativo para comprender las enfermedades psiquiátricas y
su base neurobiológica.

Los circuitos no se explican solo con texto: se recorren sobre un cerebro
tridimensional construido con datos reales. La superficie cortical es el
promedio del Human Connectome Project, los núcleos profundos vienen del atlas
de Melbourne y los fascículos de sustancia blanca del atlas poblacional
HCP1065, promediado sobre 1.065 personas.

## Lo que distingue a este material

Cada tramo de cada circuito declara de qué evidencia proviene, y el dibujo lo
muestra sin que haya que leer la letra chica:

- **Cable sólido**: hay un fascículo medido por imágenes de difusión en el atlas.
- **Arco de guiones**: la conexión se conoce por investigación, pero no tiene un
  fascículo con nombre en ese atlas.
- **Arco punteado**: es un trayecto didáctico esquemático.

Esto importa especialmente en psiquiatría. Dibujar "la vía alterada en la
esquizofrenia" con la misma confianza visual que el tracto corticoespinal sería
engañoso. Por eso cada circuito psiquiátrico trae además una lista explícita de
**lo que no afirma**, y citas con DOI verificables.

## Contenido
https://dr-ayax-cucatto.github.io/Neuropsiquiatria/

| Página | Qué muestra |
|---|---|
| `index.html` | Portada |
| `psicosis.html` | Dopamina, glutamato y psicosis: cuatro circuitos en español |
| `somatotopy.html` | Explorador tridimensional del cerebro (interfaz en inglés) |
| `creditos.html` | Citas, fuentes y licencias |

### Los cuatro circuitos de psicosis

1. **La vía mesolímbica, como la dibuja el manual.** El relato clásico de
   cátedra, el que se toma en el examen.
2. **La vía mesocortical, como la dibuja el manual.** Su otra mitad, con la
   advertencia de que ninguno de sus tramos está medido.
3. **Dónde está realmente la alteración dopaminérgica.** El metaanálisis que
   puso a prueba la hipótesis mesolímbica y encontró la alteración presináptica
   en el estriado asociativo dorsal, no en el límbico.
4. **Hipofunción NMDA y el impulso hipocampal sobre la dopamina.** El circuito
   que une la hipótesis glutamatérgica con la dopaminérgica.

Cada uno se puede reproducir sobre el cerebro tridimensional: una luz recorre
el trayecto, estación por estación.

## Advertencia de uso

Todas las imágenes provienen de atlas promedio poblacionales, con fines
docentes. No corresponden a ningún paciente, no permiten leer un cerebro
individual y **no constituyen material de uso clínico ni apoyo diagnóstico**.
Los circuitos psiquiátricos describen modelos, no lesiones establecidas.

## Créditos

Este sitio es una **obra derivada** de
[human-brain](https://github.com/amyleesterling/human-brain), de
[Amy Robinson Sterling](https://x.com/amyneurons). El motor tridimensional, la
interfaz y la gramática visual de evidencia son suyos, publicados bajo licencia
MIT (ver `LICENSE`). El sitio original, con muchas más páginas de las que aquí
se incluyen, está en
[amyleesterling.github.io/human-brain](https://amyleesterling.github.io/human-brain/).

Los circuitos de psiquiatría (`psychiatry-chains.json`), las páginas en
español y el validador correspondiente son agregados propios.

**Datos y licencias.** Los fascículos de tractografía son el atlas HCP1065
(Yeh 2022) bajo **CC-BY-SA 4.0**: cualquier redistribución debe conservar la
atribución y publicarse bajo la misma licencia. Las parcelaciones son HCP-MMP1
(Glasser et al. 2016) y Yeo et al. (2011); los núcleos profundos, el Melbourne
Subcortex Atlas S1 (Tian et al. 2020). Los textos de licencia de FreeSurfer,
MNI152 y los atlas subcorticales están en ``. El detalle completo, con
DOI, está en `creditos.html`.

No borres `LICENSE` ni la carpeta ``: son la condición bajo la cual
este material se puede publicar.

## Publicarlo

Es un sitio estático, sin compilación ni dependencias externas. En GitHub:
*Settings → Pages → Deploy from a branch*, rama `main`, carpeta `/ (root)`.

Para probarlo localmente hace falta un servidor, porque los navegadores
bloquean `fetch` desde `file://`:

```
python3 -m http.server 8000
```

y abrir `http://localhost:8000`.

## Editar los circuitos

Los circuitos son datos, no código. Viven en `psychiatry-chains.json`:
etapas, saltos con su nivel de evidencia, citas y lista de no-afirmaciones.
Después de cualquier edición:

```
python3 scripts/validate_psychiatry_chains.py
```

El validador rechaza el archivo si un código de región no existe en el atlas,
si un salto marcado como `measured` nombra un fascículo inexistente, si falta
una cita con DOI o si falta la lista de no-afirmaciones. Un circuito sin fuente
es un rumor, y no debería dibujarse.
