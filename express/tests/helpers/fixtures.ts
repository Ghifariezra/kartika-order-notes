import fs from "node:fs";
import path from "node:path";
import type { SourceChannel } from "@/schemas/services/orders/catering-orders.schema.js";
import type { MealPeriod, ServingStyle } from "@/schemas/services/orders/order-services.schema.js";

const FIXTURES_DIR = path.resolve(import.meta.dirname, "../fixtures");

export interface MenuItemFx {
    item_name: string;
    quantity: number | null;
    quantity_unit: string | null;
    sort_order: number;
    notes: string | null;
}

export interface ServiceFx {
    service_date: string;
    meal_period: MealPeriod | null;
    ready_time: string | null;
    portion_count: number;
    serving_style: ServingStyle | null;
    package_name: string | null;
    unit_price: number | null;
    service_amount: number | null;
    notes: string | null;
    menu_items: MenuItemFx[];
}

export interface OrderFx {
    event_label: string | null;
    source_channel: SourceChannel | null;
    delivery_address: string | null;
    total_amount: number | null;
    notes: string | null;
    services: ServiceFx[];
}

export interface NamedOrderFx {
    key: string;
    description?: string;
    order: OrderFx;
}

export interface RecapRow {
    month: string;
    orders: number;
    portions: number;
    nominal: number;
}

export interface RecapFx {
    orders: NamedOrderFx[];
    expected: RecapRow[];
    expected_empty_month: RecapRow;
}

export interface InvalidCaseFx {
    key: string;
    description: string;
    from: string;
    set: Record<string, unknown>;
    unset: string[];
    expect: { status: number; field: string };
}

export interface ChatCaseFx {
    id: string;
    tags: string[];
    reference_date: string;
    text: string;
    outcome: "parsed" | "needs_clarification" | "empty_input";
    uncertain_fields: string[];
    expected: OrderFx | null;
    note: string;
}

export const readFixture = <T>(relativePath: string): T =>
    JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, relativePath), "utf8")) as T;

export const loadValidOrders = () => readFixture<NamedOrderFx[]>("orders/valid.json");
export const loadRecap = () => readFixture<RecapFx>("orders/recap.json");
export const loadInvalidCases = () =>
    readFixture<{ cases: InvalidCaseFx[] }>("orders/invalid.json").cases;
export const loadDummyChats = () => readFixture<{ cases: ChatCaseFx[] }>("chats/dummy.json").cases;

// "services[0].menu_items[1].quantity" -> ["services","0","menu_items","1","quantity"]
const splitPath = (expr: string) => expr.replace(/\[(\d+)\]/g, ".$1").split(".");

export function getPath(target: unknown, expr: string): unknown {
    return splitPath(expr).reduce<unknown>((current, key) => {
        if (typeof current !== "object" || current === null) return undefined;
        return (current as Record<string, unknown>)[key];
    }, target);
}

function walkToParent(target: object, expr: string): [Record<string, unknown>, string] {
    const keys = splitPath(expr);
    const last = keys.pop() as string;
    let cursor = target as Record<string, unknown>;
    for (const key of keys) cursor = cursor[key] as Record<string, unknown>;
    return [cursor, last];
}

export function setPath(target: object, expr: string, value: unknown): void {
    const [parent, key] = walkToParent(target, expr);
    parent[key] = value;
}

export function unsetPath(target: object, expr: string): void {
    const [parent, key] = walkToParent(target, expr);
    delete parent[key];
}

// Payload salah = salinan order valid (from) + perubahan (set/unset)
export function buildInvalidPayload(testCase: InvalidCaseFx, validOrders: NamedOrderFx[]): unknown {
    const base = validOrders.find((o) => o.key === testCase.from);
    if (!base) throw new Error(`Fixture valid "${testCase.from}" tidak ditemukan`);
    const payload = structuredClone(base.order);
    for (const [expr, value] of Object.entries(testCase.set)) setPath(payload, expr, value);
    for (const expr of testCase.unset) unsetPath(payload, expr);
    return payload;
}
