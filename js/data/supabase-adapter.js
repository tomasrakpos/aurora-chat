/* ============================================================
   آرورا — آداپتور Supabase (اختیاری)
   ------------------------------------------------------------
   فروشگاه به‌صورت پیش‌فرض با داده‌های محلی کار می‌کند.
   برای اتصال backend واقعی:
   1) schema (shop-schema.sql) را در Supabase اجرا کنید.
   2) package یا CDN کلاینت را لود کنید.
   3) در repository.js مقدار USE_SUPABASE را true بگذارید و
      متدهای مربوطه را به این آداپتور وصل کنید.
   ------------------------------------------------------------
   این فایل نمونه‌ی wiring برای چند متد پرتکرار است؛ بقیه‌ی
   متدها با همین الگو (select/insert/update) نوشته می‌شوند.
   ============================================================ */

// import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// export const SUPABASE_URL = "https://xxxx.supabase.co";
// export const SUPABASE_ANON_KEY = "eyJ...";

// export function makeSupabaseRepo() {
//   const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
//
//   return {
//     async products() {
//       const { data, error } = await sb.from("products").select("*").order("created_at", { ascending: false });
//       if (error) throw error;
//       return data.map(rowToProduct);
//     },
//
//     async productById(id) {
//       const { data, error } = await sb.from("products").select("*").eq("id", id).single();
//       if (error) return null;
//       return rowToProduct(data);
//     },
//
//     async createOrder(order) {
//       const { data, error } = await sb.from("orders").insert(toOrderRow(order)).select().single();
//       if (error) throw error;
//       return data;
//     },
//
//     async addReview(review) {
//       const { error } = await sb.from("reviews").insert({
//         product_id: review.productId,
//         user_name: review.name,
//         rating: review.rating,
//         title: review.title,
//         body: review.text,
//         suggest: review.suggest,
//       });
//       if (error) throw error;
//     },
//
//     // ... بقیه‌ی متدها با همین الگو
//   };
// }
//
// /* نگاشت ردیف دیتابیس → مدل فروشگاه */
// function rowToProduct(row) {
//   return {
//     id: row.id,
//     title: row.title,
//     cat: row.category_slug,
//     sub: row.subcategory,
//     brand: row.brand_id,
//     price: Number(row.price),
//     oldPrice: row.old_price ? Number(row.old_price) : null,
//     stock: row.stock,
//     sold: row.sold_count,
//     images: row.images || [],
//     attrs: row.attrs || {},
//     desc: row.description,
//     featured: row.is_featured,
//     deal: row.is_deal,
//     isNew: row.is_new,
//     createdAt: row.created_at?.slice(0, 10),
//   };
// }
//
// function toOrderRow(order) {
//   return {
//     trace: order.trace,
//     user_id: order.userId,
//     status: order.status,
//     pay_method: order.payMethod,
//     pay_status: order.payStatus,
//     items: order.items,
//     receiver: order.receiver,
//     address_text: order.address,
//     shipping_method: order.shipping,
//     coupon_code: order.couponCode,
//     subtotal: order.subtotal,
//     discount: order.discount,
//     shipping_cost: order.shippingCost,
//     total: order.total,
//   };
// }

export const SUPABASE_MODE = false; // پس از راه‌اندازی backend را true کنید