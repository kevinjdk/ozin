// Carga datos ficticios de demostración a través de la API, como lo haría el administrador.
// No hace nada si ya hay servicios. Uso, con Node 24:
//
//   OZIN_URL=https://... OZIN_ADMIN_EMAIL=... OZIN_ADMIN_PASSWORD=... DEMO_PASSWORD=... node scripts/seed-demo.mjs
//
// DEMO_PASSWORD es la contraseña de las cuentas ficticias. Con DEMO_APPOINTMENTS=true crea además citas.
const { OZIN_URL = 'http://localhost:8080', OZIN_ADMIN_EMAIL, OZIN_ADMIN_PASSWORD, DEMO_PASSWORD, DEMO_APPOINTMENTS } =
  process.env;
if (!OZIN_ADMIN_EMAIL || !OZIN_ADMIN_PASSWORD || !DEMO_PASSWORD) {
  console.error('Faltan OZIN_ADMIN_EMAIL, OZIN_ADMIN_PASSWORD o DEMO_PASSWORD.');
  process.exit(1);
}

const SERVICES = [
  ['Corte de cabello', 'Lavado, corte y secado. Incluye asesoría de estilo.', 45, 12],
  ['Corte y barba', 'Corte completo y perfilado de barba con toalla caliente.', 60, 18],
  ['Peinado', 'Para eventos: ondas, recogidos o alisado.', 45, 20],
  ['Tinte completo', 'Color uniforme de raíz a puntas, con tratamiento hidratante.', 120, 35],
];
const WEEKDAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'];
const shifts = (days, ...ranges) => days.flatMap((day) => ranges.map(([start, end]) => ({ day, start, end })));
const STYLISTS = [
  ['Ana Pérez', 'ana@ozin.example', ['Corte de cabello', 'Peinado', 'Tinte completo'],
    [...shifts(WEEKDAYS, ['09:00', '13:00'], ['14:00', '18:00']), ...shifts(['SATURDAY'], ['09:00', '14:00'])]],
  ['Luis Mora', 'luis@ozin.example', ['Corte de cabello', 'Corte y barba'],
    shifts([...WEEKDAYS.slice(1), 'SATURDAY'], ['10:00', '14:00'], ['15:00', '19:00'])],
];
const CUSTOMERS = ['Camila Torres', 'Diego Salazar', 'Valeria Ruiz', 'Mateo Andrade'];

async function call(method, path, token, body) {
  const response = await fetch(`${OZIN_URL}/api/v1${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${text}`);
  return text ? JSON.parse(text) : null;
}
const logIn = async (email, password) => (await call('POST', '/auth/login', null, { email, password })).accessToken;

const admin = await logIn(OZIN_ADMIN_EMAIL, OZIN_ADMIN_PASSWORD);
if ((await call('GET', '/services/manage', admin)).length > 0) {
  console.log('Ya hay servicios: no se crea nada.');
} else {
  await seed();
}

async function seed() {
  const services = {};
  for (const [name, description, durationMinutes, price] of SERVICES) {
    services[name] = (await call('POST', '/services', admin, { name, description, durationMinutes, price })).id;
  }
  const [branch] = await call('GET', '/branches');
  const stylists = [];
  for (const [fullName, email, offered, workingHours] of STYLISTS) {
    const serviceIds = offered.map((name) => services[name]);
    const { id } = await call('POST', '/stylists', admin, {
      branchId: branch.id, fullName, email, password: DEMO_PASSWORD, serviceIds, workingHours,
    });
    stylists.push({ id, serviceIds });
  }
  console.log(`Creados ${SERVICES.length} servicios y ${STYLISTS.length} estilistas.`);

  if (DEMO_APPOINTMENTS === 'true') {
    let booked = 0;
    for (const [index, fullName] of CUSTOMERS.entries()) {
      const email = `cliente${index + 1}@ozin.example`;
      await call('POST', '/auth/register', null, { fullName, email, phone: `+59399000000${index}`, password: DEMO_PASSWORD });
      const token = await logIn(email, DEMO_PASSWORD);
      // Tres citas por cliente, el máximo permitido, repartidas en las dos semanas siguientes.
      for (let visit = 0; visit < 3; visit++) {
        const stylist = stylists[(index + visit) % stylists.length];
        const serviceId = stylist.serviceIds[(index + visit) % stylist.serviceIds.length];
        for (let day = 1 + visit * 4 + (index % 2); day < 28; day++) {
          const date = new Date(Date.now() + day * 86_400_000).toISOString().slice(0, 10);
          const slots = await call('GET', `/stylists/${stylist.id}/availability?serviceId=${serviceId}&date=${date}`);
          if (slots.length === 0) continue;
          const { start } = slots[Math.floor((slots.length * (index + 1)) / (CUSTOMERS.length + 1))];
          await call('POST', '/appointments', token, { stylistId: stylist.id, serviceId, start });
          booked++;
          break;
        }
      }
    }
    console.log(`Creados ${CUSTOMERS.length} clientes ficticios y ${booked} citas.`);
  }
}
