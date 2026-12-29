/**
 * Los prospectos en un Excel o en una hoja de Google (specs 075 y 076): `npm run check:prospects`.
 *
 * Con la plantilla de verdad: agregar, escribirle, anotar y editar cambian sólo sus celdas y se leen igual después; las otras
 * hojas, los formatos, las listas y las columnas de más quedan iguales; un libro mal armado dice qué corregir; el orden, los
 * filtros, la búsqueda por número, la prioridad, el próximo paso que sale solo, lo que se perdería al subir otro, las especialidades,
 * la hoja de Google y el primer mensaje. Datos inventados. Sale con código 1 si algo falla.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

const SRC = path.resolve(import.meta.dirname, "../src");
registerHooks({
  resolve(specifier, context, nextResolve) {
    const parent = context.parentURL?.startsWith("file:") ? fileURLToPath(context.parentURL) : "";
    const base = specifier.startsWith("@/")
      ? path.join(SRC, specifier.slice(2))
      : specifier.startsWith(".") && parent.startsWith(SRC) && !/\.[cm]?[jt]sx?$/.test(specifier)
        ? path.resolve(path.dirname(parent), specifier)
        : null;
    if (!base) return nextResolve(specifier, context);
    const found = [`${base}.ts`, path.join(base, "index.ts")].find((candidate) => existsSync(candidate));
    if (!found) throw new Error(`${specifier}: no es un .ts de src/.`);
    return nextResolve(pathToFileURL(found).href, context);
  },
});
const { columnName, patchWorkbook, withLists, WorkbookError } = await import("../src/features/admin/prospects/workbook.ts");
const p = await import("../src/features/admin/prospects/prospects.ts");
const { joinNotes, splitNotes } = await import("../src/lib/prospect-priority.ts");
const d = await import("../src/features/admin/prospects/options-draft.ts");
const { readSpreadsheet } = await import("../src/features/clients/import/read-spreadsheet.ts");

let failures = 0;
const ok = (condition: unknown, label: string, extra?: unknown) => {
  if (condition) console.log("  ✓", label);
  else {
    failures++;
    console.log("  ✗", label, extra === undefined ? "" : JSON.stringify(extra).slice(0, 500));
  }
};
const failsWith = (run: () => unknown, text: RegExp) => {
  try {
    run();
    return false;
  } catch (error) {
    return text.test((error as Error).message);
  }
};
const TODAY = "2026-12-24";
/** Una configuración de prueba (spec 078): el código no trae ninguna. */
const state = (name: string, color: string | null, followUp: { step: string; days: number } | null = null, over = {}) => ({ name, color, highlighted: false, closed: false, followUp, ...over });
const PITCH = (who: string, people: string) => `Hola, {nombre}. Soy {remitente}, de Agenda360, una agenda en línea para ${who}.\n\nSus ${people} reservan solos.`;
const OPTIONS: import("../src/types/index.ts").ProspectOptions = {
  statuses: [
    state("Por contactar", null),
    state("Contactado", "#dbeafe", { step: "Volver a escribirle", days: 3 }, { followUpMessages: ["Hola, {nombre}. ¿Retomamos la conversación con {remitente}?", "Hola, {nombre}. ¿Le envío un ejemplo?"] }),
    state("No respondió", "#ffedd5", { step: "Escribirle por última vez", days: 7 }, { followUpMessages: ["Quería cerrar el tema."] }),
    state("Respondió", "#fef3c7", { step: "Contestarle", days: 0 }, { followUpMessages: ["Gracias por responder."] }),
    state("Interesado", "#fde68a", { step: "Mostrarle la agenda", days: 1 }, { highlighted: true, followUpMessages: ["¿Qué horario le conviene?"] }),
    state("Cliente", "#d1fae5", null, { highlighted: true, closed: true }),
    state("No le interesa", "#e5e7eb", null, { closed: true }),
  ],
  initialStatus: "Por contactar",
  wrote: { name: "Le escribí", status: "Contactado" },
  noteKinds: [
    { name: "Respondió", status: "Respondió" },
    { name: "No respondió", status: "No respondió" },
    { name: "Llamada", status: "Contactado" },
    { name: "Nota", status: null },
  ],
  priorities: ["Alta", "Media", "Baja"],
  messages: [
    { name: "Odontología", words: ["odonto", "dent"], text: PITCH("consultorios dentales", "pacientes") },
    { name: "Spa y estética", words: ["spa", "Estétic"], text: PITCH("spas", "clientes") },
    { name: "Medicina", words: ["medic"], text: PITCH("consultorios", "pacientes") },
    { name: "Las demás", words: [], text: PITCH("negocios que atienden con cita", "clientes") },
  ],
};
const LISTS = { statuses: OPTIONS.statuses, kinds: [OPTIONS.wrote.name, ...OPTIONS.noteKinds.map((kind) => kind.name)] };
const plain = new Uint8Array(readFileSync(path.join(SRC, "features/admin/prospects/plantilla-prospectos.xlsx")));
const template = withLists(plain, LISTS);
const sheetsOf = async (bytes: Uint8Array) => (await readSpreadsheet(new File([new Uint8Array(bytes)], "p.xlsx"))).sheets;
const bookOf = async (bytes: Uint8Array) => p.readBook(await sheetsOf(bytes), OPTIONS);
const partOf = (bytes: Uint8Array, name: string) => strFromU8(unzipSync(bytes)[name] ?? new Uint8Array());
const business = (name: string, over = {}) => ({ name, type: "Odontología", zone: "Quito", phone: "099 000 0001", website: "https://ejemplo.com", priority: null, notes: "", ...over });
/** El mismo, como lo recibe la hoja: sin la prioridad aparte. */
const cellsOf = (name: string, over = {}) => (({ priority: _priority, type: _type, ...values }) => values)(business(name, over));

console.log("La plantilla");
let book = await bookOf(template);
ok(book.prospects.length === 0 && book.history.length === 0 && book.excel?.next.prospects === 2, "vacía, lista para la primera fila", book.excel);

console.log("Agregar, escribirle, anotar y editar");
let bytes = template;
const apply = async (ops: Parameters<typeof p.excelCells>[1]) => {
  bytes = patchWorkbook(bytes, p.excelCells(book, ops));
  book = await bookOf(bytes);
};
await apply(p.addProspect(book, business("Consultorio Ñandú & Hijos <1>")));
await apply(p.addProspect(book, business("Spa Prueba", { type: "Spa y estética", phone: "0990000002" })));
ok(book.prospects.length === 2 && book.prospects[0].name === "Consultorio Ñandú & Hijos <1>" && book.prospects[0].status === "Por contactar", "dos negocios, con sus tildes y símbolos", book.prospects);
ok(book.prospects[0].phone === "099 000 0001", "el celular conserva el 0 y los espacios");
ok(failsWith(() => p.addProspect(book, business("spa  prueba".replace("  ", " "))), /ya está/), "un nombre repetido no entra");
await apply(p.wroteTo(book, "Spa Prueba", "Hola.\n\n¿Le explico?", TODAY));
ok(book.prospects[1].status === "Contactado" && book.history[0].what === "Le escribí" && book.history[0].detail === "Hola. ¿Le explico?", "«Le escribí» y pasa a «Contactado»", book.history);
ok(book.history[0].date === "24/12/2026", "con la fecha de hoy, como fecha de Excel", book.history[0].date);
await apply(p.noteAbout(book, "Spa Prueba", "Respondió", "=1+1 pregunta el precio", TODAY));
ok(book.prospects[1].status === "Respondió" && book.history[1].detail === "=1+1 pregunta el precio", "«Respondió» cambia el estado; un «=» es texto, no una fórmula", book.history[1]);
await apply(p.editProspect(book, "Spa Prueba", { status: "Interesado", nextStep: "Mostrarle la agenda", nextDate: "2026-12-26", notes: "Dos cabinas" }, TODAY));
ok(book.prospects[1].status === "Interesado" && book.prospects[1].nextDate === "2026-12-26" && book.prospects[1].notes === "Dos cabinas", "editar cambia estado, próximo paso, fecha y notas", book.prospects[1]);
ok(p.historyOf(book, "spa prueba")[0].detail === "Estado: Respondió → Interesado" && p.historyOf(book, "Spa Prueba").length === 3, "el cambio de estado queda en su historial, lo más nuevo arriba");
ok(p.editProspect(book, "Spa Prueba", { status: "Interesado", nextStep: "Mostrarle la agenda", nextDate: "2026-12-26", notes: "Dos cabinas" }, TODAY).length === 0, "sin cambios no toca ninguna celda");
await apply(p.editProspect(book, "Spa Prueba", { status: "Interesado", nextStep: "Mostrarle la agenda", nextDate: null, notes: "Dos cabinas" }, TODAY));
ok(book.prospects[1].nextDate === null, "quitar la fecha la deja vacía");

console.log("Lo demás del Excel queda igual");
const parts = unzipSync(template);
ok(Object.keys(parts).every((name) => /sheet[12]\.xml$/.test(name) || partOf(bytes, name) === strFromU8(parts[name])), "los estilos y la «Guía», byte por byte");
const outside = (xml: string) => xml.replace(/<sheetData>[\s\S]*<\/sheetData>/, "").replace(/<dimension[^>]*>/, "");
ok(outside(partOf(bytes, "xl/worksheets/sheet1.xml")) === outside(partOf(template, "xl/worksheets/sheet1.xml")), "las listas, los colores, los filtros y los anchos de la hoja");
ok(/<c r="H3" s="\d+"\/>/.test(partOf(bytes, "xl/worksheets/sheet1.xml")) && /<c r="A2" s="(\d+)" t="date"|<c r="A2" s="\d+"><v>46380<\/v>/.test(partOf(bytes, "xl/worksheets/sheet2.xml")), "cada celda conserva su formato", partOf(bytes, "xl/worksheets/sheet2.xml").slice(900, 1400));
const extra = patchWorkbook(bytes, [
  { sheet: "Prospectos", row: 1, column: 10, value: "Instagram" },
  { sheet: "Prospectos", row: 2, column: 10, value: "@ejemplo" },
]);
const extraBook = await bookOf(extra);
const edited = patchWorkbook(extra, p.excelCells(extraBook, p.wroteTo(extraBook, "Consultorio Ñandú & Hijos <1>", "Hola", TODAY)));
ok((await sheetsOf(edited))[0].rows[1][9] === "@ejemplo", "una columna que agregó el dueño sigue ahí");
const far = patchWorkbook(template, [{ sheet: "Historial", row: 700, column: 1, value: { date: TODAY } }]);
ok((await sheetsOf(far))[1].rows[699]?.[0] === "24/12/2026", "después de la última fila con formato, toma el de la de arriba", (await sheetsOf(far))[1].rows[699]);
ok(columnName(1) === "A" && columnName(26) === "Z" && columnName(27) === "AA" && columnName(703) === "AAA", "los nombres de las columnas");

console.log("Un libro guardado por Excel, con textos compartidos y fórmulas");
const shared = unzipSync(bytes);
shared["xl/worksheets/sheet1.xml"] = strToU8(
  strFromU8(shared["xl/worksheets/sheet1.xml"]).replace(/<row r="3"[^>]*>/, (row) => row.replace(">", ' spans="1:9">')).replace(/<c r="I3"[^>]*>[\s\S]*?<\/c>/, '<c r="I3" s="2"><f>1+1</f><v>2</v></c>'),
);
shared["xl/calcChain.xml"] = strToU8('<calcChain xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><c r="I3" i="1"/></calcChain>');
shared["[Content_Types].xml"] = strToU8(strFromU8(shared["[Content_Types].xml"]).replace("</Types>", '<Override PartName="/xl/calcChain.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.calcChain+xml"/></Types>'));
const withFormula = zipSync(shared);
const formulaBook = await bookOf(withFormula);
const editOf = (prospect: (typeof formulaBook.prospects)[number], over = {}) => ({ status: prospect.status, nextStep: prospect.nextStep, nextDate: prospect.nextDate, priority: prospect.priority, notes: prospect.notes, ...over });
const replaced = patchWorkbook(withFormula, p.excelCells(formulaBook, p.editProspect(formulaBook, "Spa Prueba", editOf(formulaBook.prospects[1], { notes: "sin fórmula" }), TODAY)));
ok((await bookOf(replaced)).prospects[1].notes === "sin fórmula" && !unzipSync(replaced)["xl/calcChain.xml"] && !partOf(replaced, "[Content_Types].xml").includes("calcChain"), "al reemplazar una fórmula, quita su lista de cálculo");
ok(!/<row r="3"[^>]*spans/.test(partOf(replaced, "xl/worksheets/sheet1.xml")), "y la pista de columnas de la fila que cambió");

console.log("Lo que hay que corregir");
const sheets = await sheetsOf(bytes);
const change = (edit: (copy: typeof sheets) => void) => {
  const copy = structuredClone(sheets);
  edit(copy);
  return () => p.readBook(copy, OPTIONS);
};
ok(failsWith(change((s) => void s.splice(1, 1)), /falta la hoja «Historial»/), "sin la hoja del historial");
ok(failsWith(change((s) => (s[0].rows[0][5] = "Situación")), /«Estado» en la primera fila/), "sin la columna del estado");
ok(failsWith(change((s) => (s[0].rows[2][0] = "consultorio nandu & hijos <1>")), /dos veces/), "un negocio repetido, aunque cambien tildes o mayúsculas");
ok(failsWith(change((s) => (s[0].rows[2][0] = "")), /fila 3 no tiene el nombre/), "una fila sin nombre");
ok(!failsWith(change((s) => s[0].rows.forEach((row) => row.reverse())), /./), "las columnas en otro orden sí valen");
ok(failsWith(() => patchWorkbook(strToU8("no es un zip"), []), /Ábrelo en Excel/) && WorkbookError.prototype instanceof Error, "lo que no es un libro");

console.log("El orden, los filtros y lo que se perdería");
const row = (name: string, status: string, nextDate: string | null, at: number) => ({ row: at, name, type: "", zone: "", phone: "", website: "", status, nextStep: "", nextDate, priority: null as string | null, notes: "", stored: null });
const people = [row("a", "Cliente", "2026-12-01", 2), row("b", "Contactado", null, 3), row("c", "Interesado", "2026-12-30", 4), row("d", "Contactado", "2026-12-20", 5), row("e", "En pausa", null, 6)];
const groupsOf = (list: typeof people) => p.groupProspects(list, TODAY, OPTIONS).map((group) => `${group.title}: ${group.prospects.map((x) => x.name).join("")}`).join(", ");
ok(groupsOf(people) === "Para hoy: d, Más adelante: c, Sin próximo paso: be, Cerrados: a", "los que tocan primero y los cerrados al final", groupsOf(people));
ok(p.filtersFor(people, TODAY, OPTIONS).map((f) => `${f.label} ${f.count}`).join(", ") === "Todos 5, Para hoy 1, Contactado 2, Interesado 1, Cliente 1, En pausa 1", "los filtros, con un estado escrito a mano", p.filtersFor(people, TODAY, OPTIONS));
ok(p.dateFromCell("31/02/2026") === null && p.dateFromCell("1/2/2026") === "2026-02-01" && p.dateFromCell("mañana") === null, "una fecha que no existe no vale");
const blank = await bookOf(template);
const lost = p.lostBy(book, await bookOf(patchWorkbook(template, p.excelCells(blank, p.addProspect(blank, business("Spa Prueba"))))));
ok(lost.prospects.length === 1 && lost.prospects[0].startsWith("Consultorio") && lost.history === 3, "al subir uno viejo, dice qué falta", lost);
const same = p.lostBy(book, book);
ok(same.prospects.length === 0 && same.history === 0, "y con el mismo, nada");
const message = p.firstMessage(OPTIONS, book.prospects[0], "Jhordan");
ok(message.startsWith("Hola, Consultorio Ñandú & Hijos <1>. Soy Jhordan, de Agenda360, una agenda en línea") && message.includes("Sus pacientes") && p.firstMessage(OPTIONS, book.prospects[1], "Jhordan").includes("Sus clientes"), "el primer mensaje cambia con el tipo de negocio", message);

ok(p.firstMessage(OPTIONS, { ...book.prospects[0], name: "Dra. Ana Pérez, odontóloga" }, "Jhordan").startsWith("Hola, Dra. Ana Pérez. Soy Jhordan"), "saluda por el nombre, sin la especialidad");

console.log("Por especialidad y con la hoja de Google (spec 076)");
ok(p.typesOf(book.prospects).map((t) => `${t.type} ${t.count}`).join() === "Odontología 1,Spa y estética 1" && p.isOfType(book.prospects[0], "odontologia") && !p.isOfType(book.prospects[1], "Odontología"), "las especialidades, sin importar tildes", p.typesOf(book.prospects));
const added = p.addProspect(book, business("Otro Dental", { type: " odontologia " }))[0];
ok(added.op === "add" && added.type === "Odontología" && added.values.status === "Por contactar", "una especialidad ya escrita no abre otra pestaña", added);
ok(p.addProspect(book, business("Sin Tipo", { type: "" }))[0].op === "add" && (p.addProspect(book, business("Sin Tipo", { type: "" }))[0] as { type: string }).type === "Otros", "sin especialidad va a «Otros»");
const upload = await bookOf(patchWorkbook(template, p.excelCells(blank, [...p.addProspect(blank, business("SPA PRUEBA")), { op: "add", type: "Odontología", values: { ...cellsOf("Mismo Celular"), phone: "+593 99 000 0001", status: "", nextStep: "", nextDate: null } as never }, { op: "add", type: "Psicología", values: { ...cellsOf("Centro Nuevo"), phone: "0990000077", status: "Contactado", nextStep: "", nextDate: null } as never }, { op: "log", date: TODAY, name: "Centro Nuevo", what: "Le escribí", detail: "Hola" }, { op: "log", date: TODAY, name: "SPA PRUEBA", what: "Nota", detail: "x" }])));
const fresh = p.newFrom(book, upload);
ok(fresh.count === 1 && fresh.ops.length === 2 && JSON.stringify(fresh.ops).includes("Centro Nuevo") && !JSON.stringify(fresh.ops).includes("SPA"), "de un Excel, sólo los que no están por nombre ni por celular, con su historial", fresh);
const round = await bookOf(patchWorkbook(template, p.excelCells(blank, p.opsOf(book))));
const facts = (from: typeof book) => JSON.stringify([from.prospects.map(({ row: _row, ...rest }) => rest), from.history.map(({ row: _row, ...rest }) => rest)]);
ok(facts(round) === facts(book), "pasar todo a otro lado y volver no pierde nada", [facts(round), facts(book)]);
const google = p.readSheet({ source: "sheet", url: "", tabs: [{ type: "Psicología", prospects: [{ ...cellsOf("Centro"), status: "", nextStep: "", nextDate: "26/12/2026" }, { ...cellsOf(""), status: "", nextStep: "", nextDate: "" }] }, { type: "Odontología", prospects: [{ ...cellsOf("centro"), status: "Cliente", nextStep: "", nextDate: "" }] }], history: [] }, OPTIONS);
ok(google.prospects.length === 2 && google.prospects[0].type === "Psicología" && google.prospects[0].status === "Por contactar" && google.prospects[0].nextDate === "2026-12-26", "la hoja de Google: la especialidad es la pestaña", google.prospects);
ok(p.repeatedNames(google).join() === "centro" && p.repeatedNames(book).length === 0, "avisa el que está dos veces");
ok(failsWith(() => p.excelCells(google, []), /ya no están en un Excel/), "los cambios de la hoja no van a un Excel");

console.log("Lo que sigue y su fecha salen solos");
let auto = await bookOf(template);
const step = (over = {}) => ({ status: "", nextStep: "", nextDate: null, ...over });
const one = (status: string, over = {}) => p.readSheet({ source: "sheet", url: "", tabs: [{ type: "Spa", prospects: [{ ...cellsOf("Uno"), ...step({ status, ...over }) } as never] }], history: [{ date: "21/12/2026", name: "Uno", what: "Le escribí", detail: "" }, { date: "18/12/2026", name: "UNO", what: "Nota", detail: "" }] }, OPTIONS);
const valuesOf = (ops: ReturnType<typeof p.wroteTo>) => JSON.stringify(ops.flatMap((op) => (op.op === "set" ? [op.values] : [])));
bytes = template;
book = auto;
await apply(p.addProspect(book, business("Uno")));
ok(book.prospects[0].nextDate === null && !book.prospects[0].stored, "por contactar: sin fecha");
await apply(p.wroteTo(book, "Uno", "Hola", TODAY));
ok(book.prospects[0].nextStep === "Volver a escribirle" && book.prospects[0].nextDate === "2026-12-28", "al escribirle: volver a escribirle en 3 días, y el domingo pasa al lunes", book.prospects[0]);
await apply(p.wroteTo(book, "Uno", "Hola otra vez", "2026-12-28"));
ok(book.prospects[0].nextDate === "2026-12-31", "al escribirle otra vez, la fecha se corre", book.prospects[0].nextDate);
await apply(p.noteAbout(book, "Uno", "Respondió", "Pregunta el precio", "2026-12-29"));
ok(book.prospects[0].status === "Respondió" && book.prospects[0].nextStep === "Contestarle" && book.prospects[0].nextDate === "2026-12-29", "si respondió: contestarle hoy", book.prospects[0]);
ok(valuesOf(p.noteAbout(book, "Uno", "Nota", "Dos sillones", "2026-12-30")) === "[]", "una «Nota» no lo cambia");
ok(JSON.stringify(p.nextFor(OPTIONS, "Interesado", book.prospects[0], "2026-12-29")).includes('"Mostrarle la agenda","nextDate":"2026-12-30"'), "interesado: mostrarle la agenda mañana");
ok(p.nextFor(OPTIONS, "No le interesa", book.prospects[0], TODAY).nextDate === null && p.nextFor(OPTIONS, "Cliente", book.prospects[0], TODAY).nextStep === "", "cliente o no le interesa: se quita");
const mine = { nextStep: "Visitarla", nextDate: "2027-01-10" };
ok(p.nextFor(OPTIONS, "Contactado", mine, TODAY) === mine && p.nextFor(OPTIONS, "Cliente", mine, TODAY) === mine, "lo que puso alguien no se pisa");
ok(JSON.stringify(p.nextFor(OPTIONS, "Contactado", { nextStep: "Visitarla", nextDate: null }, TODAY)) === JSON.stringify({ nextStep: "Visitarla", nextDate: "2026-12-28" }), "si le falta la fecha, se le pone");
auto = one("Contactado");
ok(auto.prospects[0].stored && auto.prospects[0].nextDate === "2026-12-24" && p.isDue(auto.prospects[0], TODAY, OPTIONS), "a los ya contactados les sale desde su última anotación, y entran en «Para hoy»", auto.prospects[0]);
ok(valuesOf(p.editProspect(auto, "Uno", { status: "Contactado", nextStep: "Volver a escribirle", nextDate: "2026-12-24", notes: "x" }, TODAY)) === JSON.stringify([{ nextStep: "Volver a escribirle", nextDate: "2026-12-24", notes: "x" }]), "y se guarda con el próximo cambio");
ok(p.wroteTo(one("Cliente"), "Uno", "Hola", TODAY).length === 1 && one("Cliente").prospects[0].nextDate === null, "a un cliente sólo se le anota");
ok(one("Contactado", { nextDate: "la otra semana" }).prospects[0].nextDate === null, "una fecha que no se entiende no se pisa");

console.log("La fecha del contacto no es lo que sigue");
const dated = (nextDate: string, status = "Contactado") => one(status, { nextDate }).prospects[0];
ok(dated("21/12/2026").nextDate === "2026-12-24" && dated("21/12/2026").nextStep === "Volver a escribirle", "sin próximo paso y con la fecha del último contacto: se sugiere lo que sigue", dated("21/12/2026"));
ok(dated("22/12/2026").nextDate === "2026-12-22" && dated("22/12/2026").stored === null, "una fecha posterior se respeta");
ok(one("Contactado", { nextStep: "Visitarla", nextDate: "21/12/2026" }).prospects[0].nextDate === "2026-12-21", "y con un próximo paso escrito, también");
ok(dated("21/12/2026", "Cliente").nextDate === "2026-12-21", "a un cliente no se le sugiere nada");
const sameDay = one("Contactado", { nextDate: "21/12/2026" });
ok(valuesOf(p.editProspect(sameDay, "Uno", { status: "Contactado", nextStep: "", nextDate: null, priority: null, notes: "" }, TODAY)) === JSON.stringify([{ nextDate: null }]), "quitarla borra la que estaba escrita");

console.log("Buscar por número");
const numbered = (phone: string) => ({ ...people[1], phone });
const finds = (phone: string, search: string) => p.matches(numbered(phone), "all", search, TODAY, OPTIONS);
ok(["0991234567", "099 123 4567", "+593 99 123 4567", "+593991234567", "00593 99 123 4567", "123 4567", "99-123", "+593 99"].every((search) => finds("099 123 4567", search)), "escrito de cualquier forma, o una parte");
ok(["0991234567", "+593 99 123 4567", "123 4567"].every((search) => finds("+593 99 123 4567", search) && finds("593991234567", search)), "aunque en la lista esté con el 593");
ok(finds("02 234 5678 / 099 123 4567", "0991234567"), "con dos números en la celda");
ok(!finds("099 123 4567", "0991234568") && !finds("099 123 4567", "09") && !finds("", "099") && !finds("099 123 4567", "spa 123"), "otro número, menos de 3 cifras o un texto, no");
ok(p.phoneInWhatsApp("099 123 4567") === "+593 99 123 4567" && p.phoneInWhatsApp("0991234567") === "+593 99 123 4567" && p.phoneInWhatsApp("02 234 5678") === "+59322345678", "se copia como sale en WhatsApp", p.phoneInWhatsApp("02 234 5678"));

console.log("La prioridad");
ok(JSON.stringify(splitNotes("Prioridad alta: agenda por WhatsApp. Dos sedes.", OPTIONS.priorities)) === JSON.stringify({ priority: "Alta", notes: "agenda por WhatsApp. Dos sedes." }), "se separa de la nota");
ok(splitNotes("PRIORIDAD  Media agenda", OPTIONS.priorities).priority === "Media" && splitNotes("Prioridad baja.", OPTIONS.priorities).notes === "" && splitNotes("Es prioridad alta", OPTIONS.priorities).priority === null && splitNotes("Prioridad altamente", OPTIONS.priorities).priority === null, "escrita de otra forma, sola, o cuando no lo es");
ok(joinNotes("Alta", "Dos sedes", OPTIONS.priorities) === "Prioridad alta: Dos sedes" && joinNotes("Baja", "", OPTIONS.priorities) === "Prioridad baja." && joinNotes(null, "x", OPTIONS.priorities) === "x" && joinNotes("Alta", "Prioridad baja: x", OPTIONS.priorities) === "Prioridad alta: x", "y se vuelve a escribir al inicio");
bytes = template;
book = await bookOf(template);
await apply(p.addProspect(book, business("Uno", { notes: "Dos sedes" })));
await apply(p.addProspect(book, business("Dos", { priority: "Media", phone: "0990000002", notes: "Con web" })));
ok(book.prospects[1].priority === "Media" && book.prospects[1].notes === "Con web", "al agregar", book.prospects[1]);
await apply(p.editProspect(book, "Uno", { status: "Por contactar", nextStep: "", nextDate: null, priority: "Alta", notes: "Dos sedes" }, TODAY));
ok(book.prospects[0].priority === "Alta" && book.prospects[0].notes === "Dos sedes" && book.history.length === 0, "en la ficha, sin tocar la nota", book.prospects[0]);
ok(valuesOf(p.editProspect(book, "Uno", { status: "Por contactar", nextStep: "", nextDate: null, priority: null, notes: "Dos sedes" }, TODAY)) === JSON.stringify([{ notes: "Dos sedes" }]), "quitarla deja sólo la nota");
ok(valuesOf(p.wroteTo(book, "Uno", "Hola", TODAY)) === JSON.stringify([{ status: "Contactado", nextStep: "Volver a escribirle", nextDate: "2026-12-28" }]), "escribirle no la reescribe");
const ranked = [people[1], { ...people[1], name: "m", priority: "Media", row: 9 }, { ...people[1], name: "z", priority: "Alta", row: 10 }];
ok(groupsOf(ranked) === "Sin próximo paso: zmb", "sin fecha, primero la alta", groupsOf(ranked));
const mixed = [{ ...people[3], priority: "Alta" }, row("n", "Por contactar", null, 11), { ...row("f", "Por contactar", "2027-01-15", 12), priority: "Alta" }, { ...row("w", "Por contactar", "2026-12-01", 13), priority: "Baja" }, { ...row("q", "Por contactar", null, 14), priority: "Alta" }];
ok(groupsOf(mixed) === "Por contactar: qwnf, Para hoy: d", "los que faltan por contactar van antes que los de hoy, por prioridad, y al final el que espera a una fecha", groupsOf(mixed));
ok(p.filtersFor(mixed, TODAY, OPTIONS).map((f) => f.label).join() === "Todos,Por contactar,Para hoy,Contactado", "y su filtro, el primero");
ok(p.activePriority(mixed[0], OPTIONS) === null && p.activePriority(mixed[4], OPTIONS) === "Alta", "uno ya contactado no muestra prioridad");

console.log("Las prioridades de un Excel");
const list = await bookOf(patchWorkbook(template, p.excelCells(blank, [...p.addProspect(blank, business("Uno", { notes: "Agenda por WhatsApp." })), ...p.addProspect(blank, business("Dos", { phone: "0990000002", notes: "Lo atendió Ana" })), ...p.addProspect(blank, business("Tres", { phone: "0990000003", priority: "Baja", notes: "Ya tiene" })), ...p.addProspect(blank, business("Cuatro", { phone: "0990000004" }))])));
const ranks = await bookOf(patchWorkbook(template, p.excelCells(blank, [...p.addProspect(blank, business("UNO", { priority: "Alta", notes: "agenda a mano. Agenda por WhatsApp." })), ...p.addProspect(blank, business("Dos en WhatsApp", { phone: "+593 99 000 0002", priority: "Media", notes: "varias agendas. Agenda en línea." })), ...p.addProspect(blank, business("Tres", { phone: "0990000003", priority: "Alta" })), ...p.addProspect(blank, business("Cuatro", { phone: "0990000004", notes: "sin prioridad" }))])));
const given = p.newFrom(list, ranks);
ok(given.count === 0 && given.prioritized === 2 && given.ops.length === 2, "sólo a los que ya están y no tienen, por nombre o por celular", given);
ok(valuesOf(given.ops) === JSON.stringify([{ notes: "Prioridad alta: agenda a mano. Agenda por WhatsApp." }, { notes: "Prioridad media: varias agendas. Lo atendió Ana" }]), "la nota se conserva, sin repetirla", valuesOf(given.ops));

console.log("Lo que se ve antes de que conteste la hoja");
type Sheet = Parameters<typeof p.readSheet>[0];
type Ops = Parameters<typeof p.applyOps>[1];
/** Lo que hace la hoja con unos cambios, sobre lo que está escrito en ella. */
const inGoogle = (from: Sheet, ops: Ops): Sheet => {
  const after = structuredClone(from);
  for (const op of ops) {
    if (op.op === "log") after.history.push({ date: op.date.split("-").reverse().join("/"), name: op.name, what: op.what, detail: op.detail });
    else if (op.op === "set") Object.assign(after.tabs.flatMap((tab) => tab.prospects).find((one) => one.name === op.name)!, op.values);
    else (after.tabs.find((tab) => tab.type === op.type) ?? after.tabs[after.tabs.push({ type: op.type, prospects: [] }) - 1]).prospects.push({ ...op.values });
  }
  return after;
};
const written = (name: string, over = {}) => ({ name, zone: "", phone: "", website: "", status: "Por contactar", nextStep: "", nextDate: null, notes: "", ...over });
let real: Sheet = {
  source: "sheet",
  url: "",
  tabs: [
    { type: "Odontología", prospects: [written("Uno", { notes: "Prioridad alta: atiende sola." }), written("Dos", { status: "Contactado" }), written("Tres", { status: "Contactado", nextDate: "la otra semana" })] },
    { type: "Spa", prospects: [written("Cuatro", { status: "Interesado", nextStep: "Visitarla", nextDate: "2027-01-10" })] },
  ],
  history: [{ date: "21/12/2026", name: "Dos", what: "Le escribí", detail: "" }],
} as Sheet;
let shown = p.readSheet(real, OPTIONS);
const bare = (from: typeof shown) => JSON.stringify([[...from.prospects].sort((x, y) => x.name.localeCompare(y.name)).map(({ row: _row, ...rest }) => Object.entries(rest).sort()), from.history.map(({ row: _row, ...rest }) => rest)]);
const steps: [string, (from: typeof shown) => Ops][] = [
  ["escribirle", (from) => p.wroteTo(from, "Uno", "Hola", TODAY)],
  ["anotar que respondió", (from) => p.noteAbout(from, "Dos", "Respondió", "Pregunta el precio", TODAY)],
  ["una nota a quien tiene una fecha rara", (from) => p.noteAbout(from, "Tres", "Nota", "Dos sillones", TODAY)],
  ["cambiar estado, prioridad y notas", (from) => p.editProspect(from, "Cuatro", { status: "No le interesa", nextStep: "", nextDate: null, priority: "Baja", notes: "Ya tiene" }, TODAY)],
  ["agregar uno, y escribirle", (from) => p.addProspect(from, { ...business("Cinco"), type: "Veterinaria", priority: "Media" })],
  ["otra vez al nuevo", (from) => p.wroteTo(from, "Cinco", "Hola", TODAY)],
];
for (const [label, change] of steps) {
  const ops = change(shown);
  shown = p.applyOps(shown, ops);
  real = inGoogle(real, ops);
  ok(bare(shown) === bare(p.readSheet(real, OPTIONS)), `${label}: se ve igual que lo que devuelve la hoja`, [bare(shown), bare(p.readSheet(real, OPTIONS))]);
}
ok(shown.prospects.length === 5 && new Set(shown.prospects.map((one) => one.row)).size === 5, "cada uno con su lugar en la lista");

console.log("El primer mensaje");
const firstTo = (type: string, name = "Uno") => p.firstMessage(OPTIONS, { ...shown.prospects[0], type, name }, "Jhordan");
for (const [type, word] of [["Odontología", "consultorios dentales"], ["Clínica DENTAL", "consultorios dentales"], ["Spa y estética", "spas"], ["Estetica facial", "spas"], ["Especialidades médicas", "consultorios."], ["Veterinaria", "negocios que atienden con cita"], ["", "negocios que atienden con cita"]]) {
  ok(firstTo(type).includes(`una agenda en línea para ${word}`), `${type || "sin especialidad"}: el suyo`, firstTo(type));
}
ok(firstTo("Otra", "$& {remitente}, x").startsWith("Hola, $& {remitente}. Soy Jhordan,"), "un nombre raro no se mezcla con el texto", firstTo("Otra", "$& {remitente}, x"));

console.log("«No respondió» y lo que se configura (spec 078)");
type Book = typeof shown;
type Options = typeof OPTIONS;
const bookWith = (options: Options, ...rows: object[]): Book => p.readSheet({ source: "sheet", url: "", outdated: false, tabs: [{ type: "Spa", prospects: rows.map((row, at) => written(`N${at + 1}`, row)) }], history: [] } as Sheet, options);
const after = (from: Book, ops: Ops) => p.applyOps(from, ops).prospects.map((one) => [one.status, one.nextStep, one.nextDate].join("|"));
const waiting = bookWith(OPTIONS, { status: "Contactado", nextStep: "Volver a escribirle", nextDate: "24/12/2026" });
ok(after(waiting, p.noteAbout(waiting, "N1", "No respondió", "Dos mensajes", TODAY))[0] === "No respondió|Escribirle por última vez|2026-12-31", "al anotarlo cambia el estado y toca en 7 días", after(waiting, p.noteAbout(waiting, "N1", "No respondió", "Dos mensajes", TODAY)));
const silent = bookWith(OPTIONS, { status: "No respondió", nextStep: "Escribirle por última vez", nextDate: "24/12/2026" });
ok(after(silent, p.wroteTo(silent, "N1", "Hola", TODAY))[0] === "No respondió|Volver a escribirle|2026-12-28", "si le escribe otra vez, sigue en «No respondió» y la fecha se corre", after(silent, p.wroteTo(silent, "N1", "Hola", TODAY)));
ok(after(silent, p.noteAbout(silent, "N1", "Respondió", "Sí", TODAY))[0] === "Respondió|Contestarle|2026-12-24", "si al fin responde, avanza");
const keen = bookWith(OPTIONS, { status: "Interesado" });
ok(after(keen, p.noteAbout(keen, "N1", "No respondió", "No contesta", TODAY))[0] === "Interesado|Escribirle por última vez|2026-12-31", "a un interesado no lo devuelve atrás");
const own = structuredClone(OPTIONS);
own.statuses = [state("Nuevo", null), state("Le mandé", null, { step: "Llamar", days: 1 }), state("Fin", null, null, { closed: true })];
Object.assign(own, { initialStatus: "Nuevo", wrote: { name: "Le mandé mensaje", status: "Le mandé" }, noteKinds: [{ name: "Vino", status: "Fin" }], priorities: ["Muy alta", "Alta"] });
const custom = bookWith(own, { status: "" }, { status: "Contactado", nextStep: "Volver a escribirle", nextDate: "20/12/2026" }, { status: "Fin", nextDate: "20/12/2026" }, { notes: "Prioridad muy alta: x" });
ok(custom.prospects[0].status === "Nuevo" && custom.prospects[3].priority === "Muy alta" && custom.prospects[3].notes === "x", "con otros estados y prioridades, vale lo configurado", custom.prospects);
ok(after(custom, p.wroteTo(custom, "N1", "Hola", TODAY))[0] === "Le mandé|Llamar|2026-12-25" && p.wroteTo(custom, "N1", "Hola", TODAY)[0].op === "log" && (p.wroteTo(custom, "N1", "Hola", TODAY)[0] as { what: string }).what === "Le mandé mensaje", "lo que se anota al escribirle, su estado y su próximo paso");
ok(after(custom, p.noteAbout(custom, "N1", "Vino", "", TODAY))[0] === "Fin||", "una anotación puede cerrar");
ok(after(custom, p.wroteTo(custom, "N2", "Hola", TODAY))[1].startsWith("Contactado|"), "un estado que ya no está en la lista se queda como está");
ok(p.groupProspects(custom.prospects, TODAY, own).map((group) => `${group.title} ${group.prospects.length}`).join() === "Nuevo 1,Para hoy 1,Sin próximo paso 1,Cerrados 1", "sólo cierra el que dice que cierra", p.groupProspects(custom.prospects, TODAY, own));

console.log("Cambiar la configuración");
const draft = d.draftOf(OPTIONS);
ok(JSON.stringify(d.optionsOf(draft)) === JSON.stringify(OPTIONS), "abrirla y guardarla no cambia nada", d.optionsOf(draft));
const full = bookWith(OPTIONS, { status: "No respondió", nextStep: "Escribirle por última vez", nextDate: "30/12/2026", notes: "Prioridad alta: atiende sola." }, { status: "Cliente", notes: "Sin prioridad" }, { status: "Contactado", nextStep: "Visitarla", nextDate: "30/12/2026" });
ok(d.renameOps(full, draft).length === 0, "sin nombres nuevos no se toca ningún negocio");
const other = structuredClone(draft);
Object.assign(other.statuses[2], { name: " Sin respuesta ", step: "Último intento" });
other.priorities[0].name = "Urgente";
const changedOptions = d.optionsOf(other);
ok(changedOptions.statuses[2].name === "Sin respuesta" && changedOptions.noteKinds[1].status === "Sin respuesta", "al cambiarle el nombre a un estado, sus anotaciones lo siguen", changedOptions.noteKinds);
const renames = d.renameOps(full, other);
ok(JSON.stringify(renames) === JSON.stringify([{ op: "set", type: "Spa", name: "N1", values: { status: "Sin respuesta", nextStep: "Último intento", notes: "Prioridad urgente: atiende sola." } }]), "cambia sólo en quien lo tiene, y lo que escribió alguien sigue", renames);
const reread = p.readSheet({ source: "sheet", url: "", outdated: false, tabs: [{ type: "Spa", prospects: [written("N1", { status: "No respondió", nextStep: "Escribirle por última vez", nextDate: "30/12/2026", notes: "Prioridad alta: atiende sola." })] }], history: [] } as Sheet, changedOptions);
ok(JSON.stringify(d.renameOps(reread, other)) === JSON.stringify(renames), "y si se cortó a mitad, volver a guardar lo termina");
ok(d.usesOfStatus(full, draft.statuses[2]) === 1 && d.usesOfStatus(full, draft.statuses[3]) === 0 && d.usesOfPriority(full, "Alta") === 1, "dice cuántos lo tienen antes de quitarlo");
ok(d.optionsOf(d.withoutStatus(draft, draft.statuses[2].id)).noteKinds[1].status === null, "al quitar un estado, su anotación deja de cambiarlo");
ok(d.moved(draft.priorities, draft.priorities[2].id, -1).map((one) => one.name).join() === "Alta,Baja,Media" && d.moved(draft.priorities, draft.priorities[0].id, -1) === draft.priorities, "subir y bajar");
ok(d.problemOf(draft) === null && /palabras/.test(d.problemOf({ ...draft, messages: [d.newMessage("Hola"), ...draft.messages] }) ?? ""), "un mensaje sin palabras avisa");

console.log("Las listas del Excel");
const listsOf = (bytes: Uint8Array) => [...`${partOf(bytes, "xl/worksheets/sheet1.xml")}${partOf(bytes, "xl/worksheets/sheet2.xml")}`.matchAll(/<formula1>"([^<]*)"<\/formula1>/g)].map((found) => found[1]);
ok(listsOf(template).join(" / ") === "Por contactar,Contactado,No respondió,Respondió,Interesado,Cliente,No le interesa / Le escribí,Respondió,No respondió,Llamada,Nota", "las celdas ofrecen lo configurado", listsOf(template));
const colorsOf = (bytes: Uint8Array) => [(partOf(bytes, "xl/worksheets/sheet1.xml").match(/<cfRule /g) ?? []).length, /<dxfs count="(\d+)"/.exec(partOf(bytes, "xl/styles.xml"))?.[1]].join();
ok(colorsOf(template) === "6,6" && partOf(template, "xl/styles.xml").includes('rgb="FFFFEDD5"'), "con su color", colorsOf(template));
const odd = withLists(plain, { statuses: [{ name: "A & <B>", color: null }, { name: "C", color: null }], kinds: ["$1"] });
ok(listsOf(odd).join(" / ") === "A &amp; &lt;B&gt;,C / $1" && colorsOf(odd) === "0,0" && (await bookOf(odd)).prospects.length === 0, "con símbolos y sin colores, el libro sigue sirviendo", listsOf(odd));
ok(!/Contactado|Interesado|Respondió/.test(["1", "2", "3"].map((sheet) => partOf(plain, `xl/worksheets/sheet${sheet}.xml`)).join()), "la plantilla no trae ningún estado escrito");
const code = ["prospects", "options-draft", "workbook", "use-prospects", "daily-list.tsx", "../../../lib/prospects", "../../../lib/prospect-priority"].map((name) => readFileSync(path.join(SRC, "features/admin/prospects", name.endsWith(".tsx") ? name : `${name}.ts`), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "")).join();
ok(OPTIONS.statuses.every(({ name }) => !code.includes(`"${name}"`)) && !/"(alta|media|baja|Le escribí)"/i.test(code), "y el código tampoco");

console.log("La hoja recién actualizada");
const { owesStatuses, statusesSent } = await import("../src/features/admin/prospects/stale-sheet.ts");
ok(!owesStatuses(false) && !owesStatuses(true), "sin almacenamiento no se manda nada sola");
const kept = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) },
});
ok(!owesStatuses(false), "una hoja que siempre estuvo al día no se toca");
ok(!owesStatuses(true) && owesStatuses(false) && owesStatuses(false), "al contestar con el código nuevo le toca la lista, hasta que se le ponga");
statusesSent();
ok(!owesStatuses(false), "y una sola vez");

console.log("Borradores de WhatsApp según el seguimiento");
const example = { ...row("Dra. Ana, odontóloga", "Por contactar", TODAY, 2), type: "Odontología" };
const draftFor = (changes: Partial<typeof example>, messages: string[] = [], options = OPTIONS) => {
  const person = { ...example, ...changes };
  const history = messages.map((detail, index) => ({ row: index, date: "22/12/2026", name: person.name, what: options.wrote.name, detail }));
  return p.contactDraft({ options, prospects: [person], history, excel: null }, person, "Jhordan", TODAY);
};
const intro = draftFor({});
const follow = draftFor({ status: "Contactado" }, [intro.text]);
ok(intro.text === p.firstMessage(OPTIONS, example, "Jhordan"), "un primer contacto programado conserva la plantilla por especialidad");
ok(follow.label === "Seguimiento de hoy" && follow.text.startsWith("Hola, Dra. Ana.") && follow.text !== intro.text && follow.previous?.detail === intro.text, "hoy ofrece un seguimiento y conserva el mensaje anterior");
ok(draftFor({ status: "Contactado", nextDate: "2026-12-20" }).text === follow.text, "un contacto atrasado sin historial de la hoja recibe seguimiento");;
ok(draftFor({}, [intro.text]).text === follow.text, "respeta un contacto previo aunque no se haya actualizado el estado");
const secondFollow = draftFor({ status: "Contactado" }, [intro.text, follow.text.replaceAll(" ", "\n")]);
ok(follow.choices.length === 2 && secondFollow.choices.length === 1 && secondFollow.text === follow.choices[1] && secondFollow.text !== follow.text, "descarta el mensaje usado incluso con otros saltos de línea");
ok(!draftFor({ status: "Contactado" }, [intro.text, follow.text, secondFollow.text]).text, "agotados los seguimientos, deja escribir a mano");
const customConfig = d.draftOf(OPTIONS);
customConfig.statuses[1].followUpMessages = ["Hola, {nombre}, le saluda {remitente}."];
ok(draftFor({ status: "Contactado" }, [], d.optionsOf(customConfig)).text === "Hola, Dra. Ana, le saluda Jhordan.", "personaliza los seguimientos configurados");
customConfig.statuses[1].followUpMessages = [" "];
ok(d.problemOf(customConfig)?.includes("Contactado"), "indica el estado si falta un mensaje");
const finalDraft = draftFor({ status: "No respondió" }, [intro.text]);
ok(finalDraft.text.includes("cerrar el tema") && !draftFor({ status: "No respondió" }, [finalDraft.text]).text, "no repite la despedida");
ok(draftFor({ status: "Interesado" }).text.includes("horario") && draftFor({ status: "Respondió" }).text.includes("Gracias por responder"), "distingue una demostración de una respuesta");
ok(!draftFor({ status: "No le interesa" }).text && !draftFor({ status: "Cliente" }, [intro.text]).text, "sin propuestas comerciales para cerrados");

console.log("La lista del día");
const { dailyList, mobileOf } = await import("../src/lib/prospects.ts");
ok(["099 123 4567", "+593 99 123 4567", "+593 099 123 4567", "593991234567", "00593991234567", "991234567"].every((phone) => mobileOf(phone) === "593991234567"), "el mismo celular, escrito de seis formas");
ok(["", "02 234 5678", "+593 2 234 5678", "099 123 456", "0991234567 / 0997654321", "sin número"].every((phone) => mobileOf(phone) === null) && mobileOf("+57 300 123 4567") === "573001234567", "un fijo, dos números o uno incompleto no sirven; uno de otro país, sí");
let line = 0;
const lead = (name: string, status: string, over = {}) => ({ name, zone: "", phone: `09910000${String(++line).padStart(2, "0")}`, website: "", status, nextStep: "", nextDate: "", notes: "", ...over });
const wroteOn = (name: string, date: string) => ({ date, name, what: "Le escribí", detail: "Hola" });
const listOf = (prospects: ReturnType<typeof lead>[], history: ReturnType<typeof wroteOn>[] = []) =>
  p.readSheet({ source: "sheet", url: "", outdated: false, tabs: [{ type: "Odontología", prospects }], history } as never, OPTIONS);
const names = (found: { pending: { name: string }[] }) => found.pending.map(({ name }) => name).join();
const CAPS = { limit: 4, maxNew: 2 };
const crowd = [
  lead("Nuevo baja", "Por contactar", { notes: "Prioridad baja." }),
  lead("Nuevo alta", "Por contactar", { notes: "Prioridad alta." }),
  lead("Nuevo sin", "Por contactar"),
  lead("Para hoy", "Contactado", { nextStep: "x", nextDate: "24/12/2026" }),
  lead("Atrasado", "No respondió", { nextStep: "x", nextDate: "20/12/2026" }),
  lead("Mañana", "Contactado", { nextStep: "x", nextDate: "25/12/2026" }),
  lead("Cerrado", "No le interesa", { nextStep: "x", nextDate: "20/12/2026" }),
  lead("Fijo", "Por contactar", { phone: "022345678", notes: "Prioridad alta." }),
  lead("Espera", "Por contactar", { nextDate: "28/12/2026", notes: "Prioridad alta." }),
];
let day = dailyList(listOf(crowd), CAPS, TODAY);
ok(names(day) === "Nuevo alta,Nuevo baja,Atrasado,Para hoy" && day.followUps === 2 && day.fresh === 2 && day.written === 0, "primero los nuevos por prioridad; después los seguimientos, el más atrasado antes", names(day));
ok(names(dailyList(listOf(crowd), { limit: 3, maxNew: 2 }, TODAY)) === "Nuevo alta,Nuevo baja,Atrasado" && names(dailyList(listOf(crowd), { limit: 9, maxNew: 0 }, TODAY)) === "Atrasado,Para hoy", "respeta el total y los nuevos");
const busy = [...Array(8)].map((_, at) => lead(`S${at}`, "Contactado", { nextStep: "x", nextDate: "20/12/2026" }));
ok(names(dailyList(listOf([...busy, ...crowd]), CAPS, TODAY)) === "Nuevo alta,Nuevo baja,S0,S1", "muchos seguimientos no les quitan los lugares a los nuevos");
ok(names(dailyList(listOf(busy), CAPS, TODAY)) === "S0,S1,S2,S3", "sin nuevos, sus lugares son para los seguimientos");
const samePhone = [lead("N1", "Por contactar", { phone: "0990000091" }), lead("N2", "Por contactar", { phone: "0990000092" }), lead("S", "Contactado", { phone: "0990000092", nextStep: "x", nextDate: "20/12/2026" })];
ok(names(dailyList(listOf(samePhone), { limit: 2, maxNew: 1 }, TODAY)) === "N1,S", "un nuevo que no entró no le quita el lugar a otro con su celular");
let live = listOf(crowd);
live = p.applyOps(live, p.wroteTo(live, "Nuevo alta", "Hola", TODAY));
day = dailyList(live, CAPS, TODAY);
ok(names(day) === "Nuevo baja,Atrasado,Para hoy" && day.written === 1, "al escribirle a uno, sale; y no entra otro en su lugar", [names(day), day.written]);
live = p.applyOps(live, p.wroteTo(live, "Atrasado", "Hola", TODAY));
live = p.applyOps(live, p.wroteTo(live, "Nuevo baja", "Hola", TODAY));
day = dailyList(live, CAPS, TODAY);
ok(names(day) === "Para hoy" && day.written === 3, "lo escrito hoy cuenta en los dos topes", [names(day), day.written]);
ok(names(dailyList(live, { limit: 10, maxNew: 2 }, "2026-12-25")) === "Nuevo sin,Para hoy,Mañana", "al otro día empieza de cero", names(dailyList(live, { limit: 10, maxNew: 2 }, "2026-12-25")));
const answered = listOf([lead("Contestó", "Respondió", { nextStep: "x", nextDate: "24/12/2026" })], [wroteOn("Contestó", "24/12/2026")]);
ok(names(dailyList(answered, CAPS, TODAY)) === "", "a quien ya se le escribió hoy no se le repite, aunque su fecha sea hoy");
ok(names(dailyList(listOf(crowd), CAPS, TODAY, { optOuts: ["+593991000005"], skipped: ({ name }) => name === "Nuevo alta" })) === "Nuevo baja,Nuevo sin,Para hoy", "ni quien pidió BAJA ni quien se saltó hoy; entra el siguiente");
const twin = listOf([lead("A", "Por contactar", { phone: "0991111111" }), lead("B", "Por contactar", { phone: "+593 99 111 1111" })]);
ok(names(dailyList(twin, CAPS, TODAY)) === "A" && names(dailyList(p.applyOps(twin, p.wroteTo(twin, "A", "Hola", TODAY)), CAPS, TODAY)) === "", "dos negocios con el mismo celular: un solo mensaje");
const { readSkipped, saveSkipped, skipMark } = await import("../src/features/admin/prospects/skipped-today.ts");
saveSkipped(TODAY, [skipMark({ name: "Consultorio Ñandú" })]);
ok(readSkipped(TODAY).includes(skipMark({ name: "consultorio  ñandú".replace("  ", " ") })) && readSkipped("2026-12-25").length === 0 && ![...kept.values()].join().includes("andú"), "«Saltar hoy» vale hasta mañana y no guarda el nombre");
const withDaily = { ...OPTIONS, daily: { limit: 10, maxNew: 5, notify: true, time: "09:00", days: [1, 2] as (1 | 2)[] } };
const dailyDraft = d.draftOf(withDaily);
ok(JSON.stringify(d.optionsOf(dailyDraft).daily) === JSON.stringify(withDaily.daily) && !("daily" in d.optionsOf(d.draftOf(OPTIONS))), "la configuración va y vuelve igual");
ok(/Lista del día/.test(d.problemOf({ ...dailyDraft, daily: { ...dailyDraft.daily!, limit: " " } }) ?? ""), "una cantidad vacía avisa");

console.log("Las gráficas (spec 081)");
{
  const { prospectFigures, countsAsReply } = await import("../src/features/admin/prospects/prospect-figures.ts");
  ok(OPTIONS.statuses.filter((status) => countsAsReply(OPTIONS, status.name)).map((status) => status.name).join() === "Respondió,Interesado,Cliente", "sin elegirlo, cuentan los que van después de escribirle, menos los que dicen que no");
  const chosen = { ...OPTIONS, statuses: OPTIONS.statuses.map((status) => ({ ...status, replied: status.name === "No le interesa" })) };
  ok(chosen.statuses.filter((status) => countsAsReply(chosen, status.name)).map((status) => status.name).join() === "No le interesa", "y elegido, manda lo configurado");
  const entry = (date: string, name: string, what: string) => ({ date, name, what, detail: "" });
  const rows = [
    ...["Contactado", "Contactado", "Respondió", "Cliente", "No respondió"].map((status, at) => ({ ...written(`P${at + 1}`, { status }) })),
    written("P6", { status: "Por contactar" }),
    written("P1", { status: "Cliente" }),
  ];
  const sheet = p.readSheet(
    {
      source: "sheet",
      url: "",
      outdated: false,
      tabs: [{ type: "Psicología", prospects: rows }, { type: "Spa", prospects: [written("S1", { status: "Cliente" })] }],
      // TODAY es jueves 24 de diciembre: su semana empieza el 21.
      history: [entry("21/12/2026", "P1", "Le escribí"), entry("22/12/2026", "P1", "Le escribí"), entry("20/12/2026", "P2", "Le escribí"), entry("20/12/2026", "p3", "Le escribí"), entry("23/12/2026", "P2", "Respondió"), entry("01/10/2026", "P4", "Le escribí"), entry("sin fecha", "P5", "Le escribí")],
    } as Sheet,
    OPTIONS,
  );
  const figures = prospectFigures(sheet, TODAY);
  ok(JSON.stringify(figures.replies) === JSON.stringify({ wrote: 6, replied: 4, percent: 67 }), "responden 4 de 6: el que está por contactar no cuenta y el repetido, una vez", figures.replies);
  ok(figures.statuses.map(({ name, count }) => `${name} ${count}`).join() === "Por contactar 1,Contactado 2,No respondió 1,Respondió 1,Cliente 2", "los estados que tienen a alguien, en su orden", figures.statuses);
  ok(figures.weeks.map(({ value, part }) => `${value}/${part}`).join() === "0/0,0/0,0/0,0/0,2/2,1/0" && figures.weeks.at(-1)?.label === "esta" && figures.weeks.at(-2)?.shortLabel === "14/12", "cada semana, de lunes a domingo: a cuántos escribió y cuántos han respondido", figures.weeks);
  ok(JSON.stringify(figures.types) === JSON.stringify([{ type: "Psicología", percent: 60, wrote: 5, replied: 3 }]), "una especialidad entra desde 5 mensajes", figures.types);
}

if (process.argv[2]) writeFileSync(process.argv[2], edited);
console.log(failures ? `\n${failures} comprobación(es) fallaron` : "\nTodo bien");
process.exitCode = failures ? 1 : 0;
