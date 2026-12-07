#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -f "$ROOT_DIR/.env" ]]; then
  set -a
  # shellcheck source=/dev/null
  source "$ROOT_DIR/.env"
  set +a
fi

BASE_URL="${BASE_URL:-http://localhost:${SERVER_PORT:-8080}}"
ADMIN_USER="${ADMIN_USERNAME:-admin}"
ADMIN_PASS="${ADMIN_PASSWORD:-AdminTazy2026!}"

NUM_PROVEEDORES="${NUM_PROVEEDORES:-22}"
NUM_EMPLEADOS="${NUM_EMPLEADOS:-25}"
NUM_CLIENTES="${NUM_CLIENTES:-80}"
NUM_PRODUCTOS="${NUM_PRODUCTOS:-55}"
NUM_VENTAS="${NUM_VENTAS:-160}"
ANULAR_EJEMPLOS="${ANULAR_EJEMPLOS:-4}"

extract_token() {
  sed -n 's/.*"accessToken"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1
}

extract_ids() {
  grep -oE '"id"[[:space:]]*:[[:space:]]*[0-9]+' | sed -E 's/[^0-9]//g'
}

post_json() {
  local path="$1"
  local payload="$2"
  curl -sS -w "\n%{http_code}" -X POST "$BASE_URL$path" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "$payload"
}

echo "==> 1. Autenticando administrador ($ADMIN_USER) en $BASE_URL..."
LOGIN_RAW="$(curl -sS -w "\n%{http_code}" -X POST "$BASE_URL/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"$ADMIN_USER\",\"password\":\"$ADMIN_PASS\"}")"
LOGIN_CODE="$(printf '%s\n' "$LOGIN_RAW" | tail -n 1)"
LOGIN_BODY="$(printf '%s\n' "$LOGIN_RAW" | sed '$d')"

if [[ "$LOGIN_CODE" != "200" ]]; then
  echo "ERROR: Fallo autenticacion en POST /api/v1/auth/login (HTTP $LOGIN_CODE)."
  echo "$LOGIN_BODY"
  exit 1
fi

TOKEN="$(printf '%s' "$LOGIN_BODY" | extract_token)"
if [[ -z "$TOKEN" ]]; then
  echo "ERROR: No se pudo extraer accessToken de la respuesta."
  exit 1
fi
echo "    OK: sesion JWT activa para $ADMIN_USER."

echo "==> 2. Creando $NUM_PROVEEDORES proveedores con curl..."
PROV_NOMBRES=(
  "Textiles del Valle" "Hilanderías Boyacá" "Denim Andino" "Confecciones Antioquia"
  "Telas Santander" "Fibras del Norte" "Algodón Premium CO" "Moda Industrial S.A.S"
  "Acabados Textiles Sur" "Tejidos La Sabana" "Estampados Chicamocha" "Botones y Herrajes CO"
  "Lanas de Tunja" "Poliéster Ejecutivo" "Sastrería Mayorista" "Tintes Naturales Boyacá"
  "Maquila Express Centro" "Bordados Digitales CO" "Cierres y Costuras" "Lino Artesanal"
  "Insumos Moda Viva" "Distribuidora Textil Real"
)
PROV_ENCARGADOS=(
  "Carlos Méndez" "Lucía Torres" "Andrés Rojas" "Marta Gómez" "Felipe Vargas"
  "Diana Castro" "Javier Ruiz" "Paula Herrera" "Sergio Niño" "Camila Ortiz"
  "Óscar Pineda" "Natalia Suárez" "Ricardo Pardo" "Valeria Peña" "Héctor Cruz"
  "Lorena Díaz" "Mauricio León" "Andrea Blanco" "Julián Cortés" "Sofía Arias"
  "Gabriel Rincón" "Elena Jiménez"
)

prov_ok=0
prov_skip=0
for i in $(seq 1 "$NUM_PROVEEDORES"); do
  idx=$((i - 1))
  empresa="${PROV_NOMBRES[$idx]}"
  encargado="${PROV_ENCARGADOS[$idx]}"
  nit="900510$(printf '%03d' "$i")-$((i % 9 + 1))"
  tel="31050$(printf '%05d' "$i")"
  correo="proveedor$(printf '%02d' "$i")@textiles-tazy.local"
  dir="Zona Industrial Lote $i, Chiquinquirá"

  res="$(post_json "/api/v1/proveedores" \
    "{\"nombreEmpresa\":\"$empresa\",\"nit\":\"$nit\",\"encargado\":\"$encargado\",\"telefono\":\"$tel\",\"correo\":\"$correo\",\"direccion\":\"$dir\"}")"
  code="$(printf '%s\n' "$res" | tail -n 1)"
  if [[ "$code" == "201" ]]; then
    prov_ok=$((prov_ok + 1))
  elif [[ "$code" == "409" ]]; then
    prov_skip=$((prov_skip + 1))
  else
    echo "WARN proveedor #$i HTTP $code: $(printf '%s\n' "$res" | sed '$d')"
  fi
done
mapfile -t PROV_IDS < <(curl -sS -H "Authorization: Bearer $TOKEN" "$BASE_URL/api/v1/proveedores" | extract_ids)
echo "    Proveedores creados: $prov_ok (existentes omitidos: $prov_skip) | Total activos: ${#PROV_IDS[@]}"

echo "==> 3. Creando $NUM_EMPLEADOS empleados con curl (sin registrar cuentas de usuario)..."
FIRST_NAMES=(
  "Mateo" "Valentina" "Santiago" "Mariana" "Sebastián" "Camila" "Alejandro" "Sofía"
  "Nicolás" "Luciana" "Daniel" "Isabella" "Tomás" "Gabriela" "Samuel" "Paula"
  "Emiliano" "Valeria" "Martín" "Daniela" "Lucas" "Sara" "Joaquín" "Laura"
)
LAST_NAMES=(
  "Rodríguez" "Martínez" "González" "López" "Hernández" "García" "Pérez" "Sánchez"
  "Ramírez" "Torres" "Flores" "Rivera" "Morales" "Castro" "Ortiz" "Silva"
  "Rojas" "Vargas" "Mendoza" "Peña" "Cruz" "Reyes" "Jiménez" "Romero"
)
CARGOS=("Vendedor POS" "Asesor Comercial" "Jefe de Almacén" "Auxiliar de Bodega" "Cajero Principal")

emp_ok=0
emp_skip=0
for i in $(seq 1 "$NUM_EMPLEADOS"); do
  fn="${FIRST_NAMES[$(((i - 1) % ${#FIRST_NAMES[@]}))]}"
  ln="${LAST_NAMES[$(((i * 3) % ${#LAST_NAMES[@]}))]}"
  cargo="${CARGOS[$(((i - 1) % ${#CARGOS[@]}))]}"
  doc="$((1049100000 + i))"
  email="empleado$(printf '%03d' "$i")@tazy-staff.local"
  tel="31160$(printf '%05d' "$i")"
  dir="Calle $((10 + i)) # $((5 + (i % 15)))-$((10 + i)), Chiquinquirá"

  res="$(post_json "/api/v1/empleados" \
    "{\"nombre\":\"$fn $ln\",\"n_documento\":$doc,\"email\":\"$email\",\"telefono\":\"$tel\",\"direccion\":\"$dir\",\"cargo\":\"$cargo\"}")"
  code="$(printf '%s\n' "$res" | tail -n 1)"
  if [[ "$code" == "201" ]]; then
    emp_ok=$((emp_ok + 1))
  elif [[ "$code" == "409" ]]; then
    emp_skip=$((emp_skip + 1))
  else
    echo "WARN empleado #$i HTTP $code: $(printf '%s\n' "$res" | sed '$d')"
  fi
done
mapfile -t EMP_IDS < <(curl -sS -H "Authorization: Bearer $TOKEN" "$BASE_URL/api/v1/empleados" | extract_ids)
echo "    Empleados creados: $emp_ok (existentes omitidos: $emp_skip) | Total activos: ${#EMP_IDS[@]}"

echo "==> 4. Creando $NUM_CLIENTES clientes con curl..."
CITIES=("Chiquinquirá" "Tunja" "Duitama" "Sogamoso" "Bogotá" "Ubaté" "Villa de Leyva" "Zipaquirá")
cli_ok=0
cli_skip=0
for i in $(seq 1 "$NUM_CLIENTES"); do
  fn="${FIRST_NAMES[$(((i * 5) % ${#FIRST_NAMES[@]}))]}"
  ln1="${LAST_NAMES[$(((i * 7) % ${#LAST_NAMES[@]}))]}"
  ln2="${LAST_NAMES[$(((i * 11 + 2) % ${#LAST_NAMES[@]}))]}"
  city="${CITIES[$(((i - 1) % ${#CITIES[@]}))]}"
  doc="$((1053200000 + i))"
  email="cliente$(printf '%03d' "$i")@clientes-tazy.local"
  tel="32070$(printf '%05d' "$i")"
  dir="Cra $((1 + (i % 25))) # $((10 + (i % 30)))-$((10 + i)), $city"

  res="$(post_json "/api/v1/clientes" \
    "{\"nombre\":\"$fn $ln1 $ln2\",\"n_documento\":$doc,\"email\":\"$email\",\"telefono\":\"$tel\",\"direccion\":\"$dir\"}")"
  code="$(printf '%s\n' "$res" | tail -n 1)"
  if [[ "$code" == "201" ]]; then
    cli_ok=$((cli_ok + 1))
  elif [[ "$code" == "409" ]]; then
    cli_skip=$((cli_skip + 1))
  else
    echo "WARN cliente #$i HTTP $code: $(printf '%s\n' "$res" | sed '$d')"
  fi
done
mapfile -t CLIENT_IDS < <(curl -sS -H "Authorization: Bearer $TOKEN" "$BASE_URL/api/v1/clientes" | extract_ids)
echo "    Clientes creados: $cli_ok (existentes omitidos: $cli_skip) | Total activos: ${#CLIENT_IDS[@]}"

echo "==> 5. Creando $NUM_PRODUCTOS productos sin imagen via JSON + curl..."
TIPOS=("Camiseta" "Jean" "Chaqueta" "Buzo" "Camisa" "Pantalón" "Polo" "Chaleco" "Falda" "Sudadera")
MODELOS=(
  "Oversize Urbana" "Slim Fit Clásica" "Bomber Impermeable" "Capota Algodón"
  "Lino Oxford" "Cargo Stretch" "Piqué Ejecutivo" "Acolchado Térmico"
  "Midi Plisada" "Fleece Premium"
)
COLORES=("Negro" "Azul Índigo" "Blanco Hueso" "Verde Oliva" "Terracota" "Gris Jaspe" "Beige Arena" "Vino Tinto")
TALLAS=("XS" "S" "M" "L" "XL" "28" "30" "32" "34" "36")

prod_ok=0
prod_skip=0
for i in $(seq 1 "$NUM_PRODUCTOS"); do
  tipo="${TIPOS[$(((i - 1) % ${#TIPOS[@]}))]}"
  modelo="${MODELOS[$(((i * 3) % ${#MODELOS[@]}))]}"
  color="${COLORES[$(((i - 1) % ${#COLORES[@]}))]}"
  talla="${TALLAS[$(((i - 1) % ${#TALLAS[@]}))]}"
  sku="TAZ-SEED-$(printf '%03d' "$i")"
  nombre="$tipo $modelo #$i"
  desc="Prenda textil $tipo línea $modelo color $color talla $talla"
  precio=$((38000 + (i % 15) * 9500))
  if (( i % 5 == 0 )); then
    piva="0.05"
  else
    piva="0.19"
  fi
  if (( i > 50 )); then
    stock=$(( (i % 5) + 2 ))
    stock_min=10
  else
    stock=$((150 + (i % 7) * 15))
    stock_min=10
  fi

  prov_id_json="null"
  if (( ${#PROV_IDS[@]} > 0 )); then
    prov_id_json="${PROV_IDS[$(((i - 1) % ${#PROV_IDS[@]}))]}"
  fi

  res="$(post_json "/api/v1/productos" \
    "{\"sku\":\"$sku\",\"nombre\":\"$nombre\",\"color\":\"$color\",\"descripcion\":\"$desc\",\"precio\":$precio,\"pIva\":$piva,\"stock\":$stock,\"stockMinimo\":$stock_min,\"tipo\":\"$tipo\",\"talla\":\"$talla\",\"idProveedor\":$prov_id_json}")"
  code="$(printf '%s\n' "$res" | tail -n 1)"
  if [[ "$code" == "201" ]]; then
    prod_ok=$((prod_ok + 1))
  elif [[ "$code" == "409" ]]; then
    prod_skip=$((prod_skip + 1))
  elif [[ "$code" == "415" || "$code" == "400" || "$code" == "500" ]]; then
    echo "ERROR: POST /api/v1/productos sin imagen devolvio HTTP $code."
    echo "$(printf '%s\n' "$res" | sed '$d')"
    echo "Sugerencia: si el backend en localhost:8080 corria con una compilacion anterior, reinicialo para cargar ProductoController actualizado y vuelve a ejecutar este script."
    exit 2
  else
    echo "WARN producto #$i HTTP $code: $(printf '%s\n' "$res" | sed '$d')"
  fi
done

mapfile -t PROD_IDS < <(curl -sS -H "Authorization: Bearer $TOKEN" "$BASE_URL/api/v1/productos" | extract_ids | sort -n)
mapfile -t LOW_STOCK_IDS < <(curl -sS -H "Authorization: Bearer $TOKEN" "$BASE_URL/api/v1/productos?stockBajo=true" | extract_ids | sort -n)
echo "    Productos creados: $prod_ok (existentes omitidos: $prod_skip) | Total activos: ${#PROD_IDS[@]} (stock bajo: ${#LOW_STOCK_IDS[@]})"

SELLABLE_IDS=()
for pid in "${PROD_IDS[@]}"; do
  is_low=0
  for lid in "${LOW_STOCK_IDS[@]}"; do
    if [[ "$pid" == "$lid" ]]; then
      is_low=1
      break
    fi
  done
  if (( is_low == 0 )); then
    SELLABLE_IDS+=("$pid")
  fi
done
if (( ${#SELLABLE_IDS[@]} == 0 )); then
  SELLABLE_IDS=("${PROD_IDS[@]}")
fi

if (( ${#CLIENT_IDS[@]} == 0 || ${#EMP_IDS[@]} == 0 || ${#SELLABLE_IDS[@]} == 0 )); then
  echo "ERROR: Se necesitan clientes, empleados y productos con stock disponible para generar ventas."
  exit 1
fi

SELLABLE_COUNT="${#SELLABLE_IDS[@]}"

echo "==> 6. Creando $NUM_VENTAS ventas inventadas con curl..."
METODOS=("EFECTIVO" "NEQUI" "TARJETA" "TRANSFERENCIA" "DAVIPLATA")
CREATED_SALE_IDS=()
venta_ok=0

for i in $(seq 1 "$NUM_VENTAS"); do
  cid="${CLIENT_IDS[$(((i - 1) % ${#CLIENT_IDS[@]}))]}"
  eid="${EMP_IDS[$(((i * 3) % ${#EMP_IDS[@]}))]}"
  metodo="${METODOS[$(((i - 1) % ${#METODOS[@]}))]}"

  idx1=$(( (i - 1) % SELLABLE_COUNT ))
  p1="${SELLABLE_IDS[$idx1]}"
  q1=$(( (i % 2) + 1 ))
  detalles="[{\"id_producto\":$p1,\"cantidad\":$q1}"

  if (( i % 2 == 0 && SELLABLE_COUNT > 1 )); then
    idx2=$(( (i + 7) % SELLABLE_COUNT ))
    if (( idx2 == idx1 )); then
      idx2=$(( (idx1 + 1) % SELLABLE_COUNT ))
    fi
    p2="${SELLABLE_IDS[$idx2]}"
    detalles="$detalles,{\"id_producto\":$p2,\"cantidad\":1}"
  fi

  if (( i % 5 == 0 && SELLABLE_COUNT > 2 )); then
    idx3=$(( (i + 17) % SELLABLE_COUNT ))
    if (( idx3 != idx1 )); then
      p3="${SELLABLE_IDS[$idx3]}"
      detalles="$detalles,{\"id_producto\":$p3,\"cantidad\":1}"
    fi
  fi
  detalles="$detalles]"

  res="$(post_json "/api/v1/ventas" \
    "{\"id_cliente\":$cid,\"id_empleado\":$eid,\"metodo_pago\":\"$metodo\",\"detalles\":$detalles}")"
  code="$(printf '%s\n' "$res" | tail -n 1)"
  body="$(printf '%s\n' "$res" | sed '$d')"
  if [[ "$code" == "201" ]]; then
    venta_ok=$((venta_ok + 1))
    sid="$(printf '%s' "$body" | sed -n 's/^\{"id":\([0-9]*\).*/\1/p')"
    if [[ -n "$sid" ]]; then
      CREATED_SALE_IDS+=("$sid")
    fi
  else
    echo "WARN venta #$i HTTP $code: $body"
  fi
done
echo "    Ventas creadas via curl: $venta_ok"

anul_ok=0
for pos in 2 18 45 90; do
  if (( anul_ok < ANULAR_EJEMPLOS && pos < ${#CREATED_SALE_IDS[@]} )); then
    sid="${CREATED_SALE_IDS[$pos]}"
    code="$(curl -sS -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/v1/ventas/$sid/anular" \
      -H "Authorization: Bearer $TOKEN")"
    if [[ "$code" == "200" ]]; then
      anul_ok=$((anul_ok + 1))
    fi
  fi
done
echo "    Ventas anuladas de ejemplo: $anul_ok"

echo "==> 7. Resumen final desde GET /api/v1/dashboard/resumen:"
curl -sS -H "Authorization: Bearer $TOKEN" "$BASE_URL/api/v1/dashboard/resumen"
echo ""
