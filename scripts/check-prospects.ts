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
const { columnName, patchWorkbook, WorkbookError } = await import("../src/features/admin/prospects/workbook.ts");
const p = await import("../src/features/admin/prospects/prospects.ts");
const { joinNotes, splitNotes } = await import("../src/features/admin/prospects/priority.ts");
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
const template = new Uint8Array(readFileSync(path.join(SRC, "features/admin/prospects/plantilla-prospectos.xlsx")));
const sheetsOf = async (bytes: Uint8Array) => (await readSpreadsheet(new File([new Uint8Array(bytes)], "p.xlsx"))).sheets;
const bookOf = async (bytes: Uint8Array) => p.readBook(await sheetsOf(bytes));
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
  return () => p.readBook(copy);
};
ok(failsWith(change((s) => void s.splice(1, 1)), /falta la hoja «Historial»/), "sin la hoja del historial");
ok(failsWith(change((s) => (s[0].rows[0][5] = "Situación")), /«Estado» en la primera fila/), "sin la columna del estado");
ok(failsWith(change((s) => (s[0].rows[2][0] = "consultorio nandu & hijos <1>")), /dos veces/), "un negocio repetido, aunque cambien tildes o mayúsculas");
ok(failsWith(change((s) => (s[0].rows[2][0] = "")), /fila 3 no tiene el nombre/), "una fila sin nombre");
ok(!failsWith(change((s) => s[0].rows.forEach((row) => row.reverse())), /./), "las columnas en otro orden sí valen");
ok(failsWith(() => patchWorkbook(strToU8("no es un zip"), []), /Ábrelo en Excel/) && WorkbookError.prototype instanceof Error, "lo que no es un libro");

console.log("El orden, los filtros y lo que se perdería");
const row = (name: string, status: string, nextDate: string | null, at: number) => ({ row: at, name, type: "", zone: "", phone: "", website: "", status, nextStep: "", nextDate, priority: null as "alta" | "media" | "baja" | null, notes: "", stored: null });
const people = [row("a", "Cliente", "2026-12-01", 2), row("b", "Contactado", null, 3), row("c", "Interesado", "2026-12-30", 4), row("d", "Contactado", "2026-12-20", 5), row("e", "En pausa", null, 6)];
const groupsOf = (list: typeof people) => p.groupProspects(list, TODAY).map((group) => `${group.title}: ${group.prospects.map((x) => x.name).join("")}`).join(", ");
ok(groupsOf(people) === "Para hoy: d, Más adelante: c, Sin próximo paso: be, Cerrados: a", "los que tocan primero y los cerrados al final", groupsOf(people));
ok(p.filtersFor(people, TODAY).map((f) => `${f.label} ${f.count}`).join(", ") === "Todos 5, Para hoy 1, Contactado 2, Interesado 1, Cliente 1, En pausa 1", "los filtros, con un estado escrito a mano", p.filtersFor(people, TODAY));
ok(p.dateFromCell("31/02/2026") === null && p.dateFromCell("1/2/2026") === "2026-02-01" && p.dateFromCell("mañana") === null, "una fecha que no existe no vale");
const blank = await bookOf(template);
const lost = p.lostBy(book, await bookOf(patchWorkbook(template, p.excelCells(blank, p.addProspect(blank, business("Spa Prueba"))))));
ok(lost.prospects.length === 1 && lost.prospects[0].startsWith("Consultorio") && lost.history === 3, "al subir uno viejo, dice qué falta", lost);
const same = p.lostBy(book, book);
ok(same.prospects.length === 0 && same.history === 0, "y con el mismo, nada");
const message = p.firstMessage(book.prospects[0], "Jhordan");
ok(message.startsWith("Hola, Consultorio Ñandú & Hijos <1>. Soy Jhordan, de Agenda360, una agenda en línea") && message.includes("Sus pacientes") && p.firstMessage(book.prospects[1], "Jhordan").includes("Sus clientes"), "el primer mensaje cambia con el tipo de negocio", message);

ok(p.firstMessage({ ...book.prospects[0], name: "Dra. Ana Pérez, odontóloga" }, "Jhordan").startsWith("Hola, Dra. Ana Pérez. Soy Jhordan"), "saluda por el nombre, sin la especialidad");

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
const google = p.readSheet({ source: "sheet", url: "", tabs: [{ type: "Psicología", prospects: [{ ...cellsOf("Centro"), status: "", nextStep: "", nextDate: "26/12/2026" }, { ...cellsOf(""), status: "", nextStep: "", nextDate: "" }] }, { type: "Odontología", prospects: [{ ...cellsOf("centro"), status: "Cliente", nextStep: "", nextDate: "" }] }], history: [] });
ok(google.prospects.length === 2 && google.prospects[0].type === "Psicología" && google.prospects[0].status === "Por contactar" && google.prospects[0].nextDate === "2026-12-26", "la hoja de Google: la especialidad es la pestaña", google.prospects);
ok(p.repeatedNames(google).join() === "centro" && p.repeatedNames(book).length === 0, "avisa el que está dos veces");
ok(failsWith(() => p.excelCells(google, []), /ya no están en un Excel/), "los cambios de la hoja no van a un Excel");

console.log("Lo que sigue y su fecha salen solos");
let auto = await bookOf(template);
const step = (over = {}) => ({ status: "", nextStep: "", nextDate: null, ...over });
const one = (status: string, over = {}) => p.readSheet({ source: "sheet", url: "", tabs: [{ type: "Spa", prospects: [{ ...cellsOf("Uno"), ...step({ status, ...over }) } as never] }], history: [{ date: "21/12/2026", name: "Uno", what: "Le escribí", detail: "" }, { date: "18/12/2026", name: "UNO", what: "Nota", detail: "" }] });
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
ok(JSON.stringify(p.nextFor("Interesado", book.prospects[0], "2026-12-29")).includes('"Mostrarle la agenda","nextDate":"2026-12-30"'), "interesado: mostrarle la agenda mañana");
ok(p.nextFor("No le interesa", book.prospects[0], TODAY).nextDate === null && p.nextFor("Cliente", book.prospects[0], TODAY).nextStep === "", "cliente o no le interesa: se quita");
const mine = { nextStep: "Visitarla", nextDate: "2027-01-10" };
ok(p.nextFor("Contactado", mine, TODAY) === mine && p.nextFor("Cliente", mine, TODAY) === mine, "lo que puso alguien no se pisa");
ok(JSON.stringify(p.nextFor("Contactado", { nextStep: "Visitarla", nextDate: null }, TODAY)) === JSON.stringify({ nextStep: "Visitarla", nextDate: "2026-12-28" }), "si le falta la fecha, se le pone");
auto = one("Contactado");
ok(auto.prospects[0].stored && auto.prospects[0].nextDate === "2026-12-24" && p.isDue(auto.prospects[0], TODAY), "a los ya contactados les sale desde su última anotación, y entran en «Para hoy»", auto.prospects[0]);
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
const finds = (phone: string, search: string) => p.matches(numbered(phone), "all", search, TODAY);
ok(["0991234569", "099 123 4569", "+593 99 123 4569", "+593991234569", "00593 99 123 4569", "586 6505", "99-586", "+593 99"].every((search) => finds("099 123 4569", search)), "escrito de cualquier forma, o una parte");
ok(["0991234569", "+593 99 123 4569", "586 6505"].every((search) => finds("+593 99 123 4569", search) && finds("593991234569", search)), "aunque en la lista esté con el 593");
ok(finds("02 234 5678 / 099 123 4569", "0991234569"), "con dos números en la celda");
ok(!finds("099 123 4569", "0991234570") && !finds("099 123 4569", "09") && !finds("", "099") && !finds("099 123 4569", "spa 586"), "otro número, menos de 3 cifras o un texto, no");
ok(p.phoneInWhatsApp("099 123 4569") === "+593 99 123 4569" && p.phoneInWhatsApp("0991234569") === "+593 99 123 4569" && p.phoneInWhatsApp("02 234 5678") === "+59322345678", "se copia como sale en WhatsApp", p.phoneInWhatsApp("02 234 5678"));

console.log("La prioridad");
ok(JSON.stringify(splitNotes("Prioridad alta: agenda por WhatsApp. Dos sedes.")) === JSON.stringify({ priority: "alta", notes: "agenda por WhatsApp. Dos sedes." }), "se separa de la nota");
ok(splitNotes("PRIORIDAD  Media agenda").priority === "media" && splitNotes("Prioridad baja.").notes === "" && splitNotes("Es prioridad alta").priority === null && splitNotes("Prioridad altamente").priority === null, "escrita de otra forma, sola, o cuando no lo es");
ok(joinNotes("alta", "Dos sedes") === "Prioridad alta: Dos sedes" && joinNotes("baja", "") === "Prioridad baja." && joinNotes(null, "x") === "x" && joinNotes("alta", "Prioridad baja: x") === "Prioridad alta: x", "y se vuelve a escribir al inicio");
bytes = template;
book = await bookOf(template);
await apply(p.addProspect(book, business("Uno", { notes: "Dos sedes" })));
await apply(p.addProspect(book, business("Dos", { priority: "media", phone: "0990000002", notes: "Con web" })));
ok(book.prospects[1].priority === "media" && book.prospects[1].notes === "Con web", "al agregar", book.prospects[1]);
await apply(p.editProspect(book, "Uno", { status: "Por contactar", nextStep: "", nextDate: null, priority: "alta", notes: "Dos sedes" }, TODAY));
ok(book.prospects[0].priority === "alta" && book.prospects[0].notes === "Dos sedes" && book.history.length === 0, "en la ficha, sin tocar la nota", book.prospects[0]);
ok(valuesOf(p.editProspect(book, "Uno", { status: "Por contactar", nextStep: "", nextDate: null, priority: null, notes: "Dos sedes" }, TODAY)) === JSON.stringify([{ notes: "Dos sedes" }]), "quitarla deja sólo la nota");
ok(valuesOf(p.wroteTo(book, "Uno", "Hola", TODAY)) === JSON.stringify([{ status: "Contactado", nextStep: "Volver a escribirle", nextDate: "2026-12-28" }]), "escribirle no la reescribe");
const ranked = [people[1], { ...people[1], name: "m", priority: "media" as const, row: 9 }, { ...people[1], name: "z", priority: "alta" as const, row: 10 }];
ok(groupsOf(ranked) === "Sin próximo paso: zmb", "sin fecha, primero la alta", groupsOf(ranked));

console.log("Las prioridades de un Excel");
const list = await bookOf(patchWorkbook(template, p.excelCells(blank, [...p.addProspect(blank, business("Uno", { notes: "Agenda por WhatsApp." })), ...p.addProspect(blank, business("Dos", { phone: "0990000002", notes: "Lo atendió Ana" })), ...p.addProspect(blank, business("Tres", { phone: "0990000003", priority: "baja", notes: "Ya tiene" })), ...p.addProspect(blank, business("Cuatro", { phone: "0990000004" }))])));
const ranks = await bookOf(patchWorkbook(template, p.excelCells(blank, [...p.addProspect(blank, business("UNO", { priority: "alta", notes: "agenda a mano. Agenda por WhatsApp." })), ...p.addProspect(blank, business("Dos en WhatsApp", { phone: "+593 99 000 0002", priority: "media", notes: "varias agendas. Agenda en línea." })), ...p.addProspect(blank, business("Tres", { phone: "0990000003", priority: "alta" })), ...p.addProspect(blank, business("Cuatro", { phone: "0990000004", notes: "sin prioridad" }))])));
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
let shown = p.readSheet(real);
const bare = (from: typeof shown) => JSON.stringify([[...from.prospects].sort((x, y) => x.name.localeCompare(y.name)).map(({ row: _row, ...rest }) => Object.entries(rest).sort()), from.history.map(({ row: _row, ...rest }) => rest)]);
const steps: [string, (from: typeof shown) => Ops][] = [
  ["escribirle", (from) => p.wroteTo(from, "Uno", "Hola", TODAY)],
  ["anotar que respondió", (from) => p.noteAbout(from, "Dos", "Respondió", "Pregunta el precio", TODAY)],
  ["una nota a quien tiene una fecha rara", (from) => p.noteAbout(from, "Tres", "Nota", "Dos sillones", TODAY)],
  ["cambiar estado, prioridad y notas", (from) => p.editProspect(from, "Cuatro", { status: "No le interesa", nextStep: "", nextDate: null, priority: "baja", notes: "Ya tiene" }, TODAY)],
  ["agregar uno, y escribirle", (from) => p.addProspect(from, { ...business("Cinco"), type: "Veterinaria", priority: "media" })],
  ["otra vez al nuevo", (from) => p.wroteTo(from, "Cinco", "Hola", TODAY)],
];
for (const [label, change] of steps) {
  const ops = change(shown);
  shown = p.applyOps(shown, ops);
  real = inGoogle(real, ops);
  ok(bare(shown) === bare(p.readSheet(real)), `${label}: se ve igual que lo que devuelve la hoja`, [bare(shown), bare(p.readSheet(real))]);
}
ok(shown.prospects.length === 5 && new Set(shown.prospects.map((one) => one.row)).size === 5, "cada uno con su lugar en la lista");

console.log("El primer mensaje");
for (const [type, word] of [["Odontología", "consultorios dentales"], ["Psicología", "psicólogos"], ["Fisioterapia", "fisioterapeutas"], ["Spa y estética", "spas"], ["Medicina general", "consultorios"], ["Especialidades médicas", "consultorios"], ["Nutrición", "consultorios"], ["Veterinaria", "negocios que atienden con cita"]]) {
  const text = p.firstMessage({ ...shown.prospects[0], type }, "Jhordan");
  ok(text.includes(`una agenda en línea para ${word}`) && text.split("•").length === 4 && text.includes("un correo para confirmar") && text.length < 800, `${type}: qué es, cómo ayuda y qué se le propone`, text);
}

if (process.argv[2]) writeFileSync(process.argv[2], edited);
console.log(failures ? `\n${failures} comprobación(es) fallaron` : "\nTodo bien");
process.exitCode = failures ? 1 : 0;
