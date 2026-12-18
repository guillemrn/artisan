# Cobro con Stripe — cómo dejarlo listo

Todo empieza en **modo de prueba**. Cuando funcione de punta a punta, se repite en modo real con llaves reales.

## 1. Productos y precios (Stripe › Catálogo de productos)

Crea un producto **Grofit Pro** con dos precios recurrentes en **MXN**, marcando que el precio **incluye impuestos**:

| Precio | Monto | Cada |
|---|---|---|
| Mensual | $149 | mes |
| Anual | $1,490 | año |

Guarda el ID de cada precio (empieza con `price_`).

## 2. Cupones de precio fundador (Stripe › Cupones)

| Cupón | Descuento | Duración | Canjes máximos |
|---|---|---|---|
| Fundador mensual | $50 MXN fijo | Varios meses: 12 | 50 |
| Fundador anual | $500 MXN fijo | Una vez | 50 |

Así el mensual queda en $99 el primer año y luego $149; el anual en $990 el primer año y luego $1,490. Guarda el ID de cada cupón.

## 3. Portal de clientes (Configuración › Facturación › Portal de clientes)

Activa: actualizar método de pago, ver facturas, cancelar **al final del periodo** y cambiar entre el precio mensual y el anual.

## 4. Webhook (Desarrolladores › Webhooks)

- URL: `https://uguvikzjjdmzrjdtsciw.supabase.co/functions/v1/stripe-webhook`
- Eventos: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`
- Guarda el secreto de firma (empieza con `whsec_`).

## 5. Secretos en Supabase (Edge Functions › Secrets)

| Nombre | Valor |
|---|---|
| `STRIPE_SECRET_KEY` | Llave secreta de prueba (`sk_test_…`) |
| `STRIPE_WEBHOOK_SECRET` | `whsec_…` del paso 4 |
| `STRIPE_PRICE_PRO_MONTH` | `price_…` mensual |
| `STRIPE_PRICE_PRO_YEAR` | `price_…` anual |
| `STRIPE_COUPON_FOUNDER_MONTH` | ID del cupón mensual |
| `STRIPE_COUPON_FOUNDER_YEAR` | ID del cupón anual |

Las llaves secretas nunca van en el código ni en el chat: solo aquí.

## 6. Prueba

1. En `localhost:8080/planes` toca **Pasar a Pro** (en desarrollo se puede comprar antes del 12 de enero).
2. Paga con la tarjeta de prueba `4242 4242 4242 4242`, cualquier fecha futura y cualquier CVC.
3. Al volver, Ajustes › Tu plan debe decir **Tienes Pro** y **Administrar pago y factura** debe abrir el portal.
4. Cancela desde el portal: debe decir “Pro sigue activo hasta el …”.

## Antes de pasar a real

- Borra las filas de prueba de `public.subscriptions` (cuentan como lugares de fundador).
- Repite pasos 1–5 en modo real y cambia los secretos.
- Confirma con tu contador cómo facturar (CFDI).

## Piezas en el código

- `src/lib/plans.ts`: la regla única (lanzamiento 12 ene 2027, prueba de 14 días, límites de Gratis).
- `supabase/functions/create-checkout`, `billing-portal`, `stripe-webhook`.
- Tabla `public.subscriptions`: solo la escribe el webhook.
- En desarrollo, `?plan_preview=free|trial|pro` simula cómo se verá después del lanzamiento (`?plan_preview=off` lo quita).
