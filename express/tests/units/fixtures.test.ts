import {
    buildInvalidPayload,
    type ChatCaseFx,
    getPath,
    loadDummyChats,
    loadInvalidCases,
    loadRecap,
    loadValidOrders,
    type OrderFx,
    readFixture,
} from "@tests/helpers/fixtures.js";
import { expect } from "chai";
import { SOURCE_CHANNELS } from "@/schemas/services/orders/catering-orders.schema.js";
import { MEAL_PERIODS, SERVING_STYLES } from "@/schemas/services/orders/order-services.schema.js";

const isRealDate = (d: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
const isMoney = (v: number | null) => v === null || (Number.isInteger(v) && v >= 0);

// Aturan yang sama dengan CHECK constraint di migrasi 004.
// lenient = hasil baca chat boleh punya alamat/jadwal makan NULL (belum dikoreksi pemilik)
function problemsOf(o: OrderFx, lenient: boolean): string[] {
    const p: string[] = [];
    if (o.delivery_address === null ? !lenient : o.delivery_address.trim() === "")
        p.push("delivery_address");
    if (o.source_channel !== null && !SOURCE_CHANNELS.includes(o.source_channel))
        p.push("source_channel");
    if (!isMoney(o.total_amount)) p.push("total_amount");
    if (o.services.length === 0) p.push("services kosong");

    o.services.forEach((s, i) => {
        const at = `services[${i}]`;
        if (!isRealDate(s.service_date)) p.push(`${at}.service_date`);
        if (s.meal_period === null ? !lenient : !MEAL_PERIODS.includes(s.meal_period))
            p.push(`${at}.meal_period`);
        if (!Number.isInteger(s.portion_count) || s.portion_count <= 0)
            p.push(`${at}.portion_count`);
        if (s.serving_style !== null && !SERVING_STYLES.includes(s.serving_style))
            p.push(`${at}.serving_style`);
        if (!isMoney(s.unit_price)) p.push(`${at}.unit_price`);
        if (!isMoney(s.service_amount)) p.push(`${at}.service_amount`);
        if (s.ready_time !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.ready_time))
            p.push(`${at}.ready_time`);

        s.menu_items.forEach((m, j) => {
            const item = `${at}.menu_items[${j}]`;
            if (m.item_name.trim() === "") p.push(`${item}.item_name`);
            if (m.quantity !== null && m.quantity <= 0) p.push(`${item}.quantity`);
            if (m.sort_order !== j + 1) p.push(`${item}.sort_order`);
        });
    });
    return p;
}

describe("fixtures: orders/valid.json", () => {
    const valid = loadValidOrders();

    it("key unik", () => {
        expect(new Set(valid.map((v) => v.key)).size).to.equal(valid.length);
    });

    for (const v of valid) {
        it(`${v.key} memenuhi aturan skema`, () => {
            expect(problemsOf(v.order, false)).to.deep.equal([]);
        });
    }
});

describe("fixtures: orders/recap.json", () => {
    const recap = loadRecap();

    it("setiap order memenuhi aturan skema", () => {
        for (const o of recap.orders) expect(problemsOf(o.order, false), o.key).to.deep.equal([]);
    });

    it("angka expected sama dengan hitungan ulang dari dataset", () => {
        const byMonth = new Map<string, { orders: number; portions: number; nominal: number }>();
        for (const { order } of recap.orders) {
            const month = order.services
                .map((s) => s.service_date)
                .sort()[0]
                ?.slice(0, 7) as string;
            const row = byMonth.get(month) ?? { orders: 0, portions: 0, nominal: 0 };
            row.orders += 1;
            row.portions += order.services.reduce((sum, s) => sum + s.portion_count, 0);
            row.nominal += order.total_amount ?? 0;
            byMonth.set(month, row);
        }
        const computed = [...byMonth.entries()].sort().map(([month, r]) => ({ month, ...r }));
        expect(computed).to.deep.equal(recap.expected);
    });
});

describe("fixtures: orders/invalid.json", () => {
    const valid = loadValidOrders();
    const cases = loadInvalidCases();

    it("key unik dan field diisi", () => {
        expect(new Set(cases.map((c) => c.key)).size).to.equal(cases.length);
        for (const c of cases) expect(c.expect.field, c.key).to.not.equal("");
    });

    for (const c of cases) {
        it(`${c.key}: payload dapat dibangun dan berbeda dari aslinya`, () => {
            const payload = buildInvalidPayload(c, valid);
            const original = valid.find((v) => v.key === c.from)?.order;
            expect(payload).to.not.deep.equal(original);
        });
    }
});

describe("fixtures: chats/dummy.json", () => {
    const chats = loadDummyChats();

    it("id unik", () => {
        expect(new Set(chats.map((c) => c.id)).size).to.equal(chats.length);
    });

    const parsed = chats.filter(
        (c): c is ChatCaseFx & { expected: OrderFx } => c.outcome === "parsed",
    );

    for (const c of parsed) {
        it(`${c.id}: kunci jawaban memenuhi aturan skema`, () => {
            expect(c.reference_date).to.match(/^\d{4}-\d{2}-\d{2}$/);
            expect(problemsOf(c.expected, true)).to.deep.equal([]);
        });

        it(`${c.id}: uncertain_fields menunjuk kolom yang NULL`, () => {
            for (const field of c.uncertain_fields)
                expect(getPath(c.expected, field), field).to.equal(null);
        });
    }

    it("kasus non-parsed punya expected null dan uncertain kosong", () => {
        for (const c of chats.filter((x) => x.outcome !== "parsed")) {
            expect(c.expected, c.id).to.equal(null);
            expect(c.uncertain_fields, c.id).to.deep.equal([]);
        }
    });

    it("kolom NULL wajib di expected selalu ditandai uncertain", () => {
        for (const c of parsed) {
            const nulls: string[] = [];
            if (c.expected.delivery_address === null) nulls.push("delivery_address");
            c.expected.services.forEach((s, i) => {
                if (s.meal_period === null) nulls.push(`services[${i}].meal_period`);
            });
            expect(c.uncertain_fields.slice().sort(), c.id).to.deep.equal(nulls.sort());
        }
    });
});

describe("fixtures: chats/preprocessing.json", () => {
    const pre = readFixture<Record<string, { input: string; expected: string }[]>>(
        "chats/preprocessing.json",
    );

    it("setiap kasus punya input dan expected", () => {
        for (const group of ["masking", "date_normalization", "time_normalization"]) {
            expect(pre[group]?.length, group).to.be.greaterThan(0);
            for (const c of pre[group] ?? []) {
                expect(c.input, group).to.be.a("string");
                expect(c.expected, group).to.be.a("string");
            }
        }
    });
});
