# Data and third-party assets

SimuCity's original software and documentation use the [MIT license](LICENSE).

The bundled geographic data derives from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The geographic databases and derived geographic data are available under the [Open Database License 1.0 (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/). This includes the map extracts in `simucity/dhanmondi.json`, `web/src/farmgate.json`, and geographic coordinates incorporated into `web/src/trials.json`. The rendered map in `web/src/dhanmondi.svg` and screenshots containing map data retain attribution. See the README and `tools/build_map.py` for provenance and regeneration.

Downloaded scenario reports containing OSM-derived geometry carry the same attribution and data-license notice. The OSM tile service has its own [usage policy](https://operations.osmfoundation.org/policies/tiles/).

Dependencies and third-party assets retain their respective licenses. For example, SUMO is distributed under EPL-2.0 with a GPL-2.0-or-later secondary license, and Leaflet uses BSD-2-Clause. The standalone web build includes notices for bundled JavaScript dependencies. Do not remove these notices or add datasets without clear reuse rights.
