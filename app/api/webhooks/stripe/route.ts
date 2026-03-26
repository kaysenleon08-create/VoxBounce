import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe-client";
import type Stripe from "stripe";

export const dynamic = "force-dynamic";

function subscriptionPeriodEndIso(sub: Stripe.Subscription): string | null {
  const ts = sub.items?.data?.[0]?.current_period_end;
  if (!ts) return null;
  return new Date(ts * 1000).toISOString();
}

export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) {
    return new Response(JSON.stringify({ received: true, noop: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  const buf = await request.text();
  const sig = request.headers.get("stripe-signature");
  if (!sig) {
    return new Response("Missing signature", { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(buf, sig, secret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  const admin = createAdminClient();

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.supabase_user_id;
        const customer = session.customer;
        if (!userId || typeof customer !== "string") break;

        let subscriptionStatus = "trialing";
        let periodEnd: string | null = null;
        const subId = session.subscription;
        if (typeof subId === "string") {
          const sub = await stripe.subscriptions.retrieve(subId);
          subscriptionStatus = sub.status;
          periodEnd = subscriptionPeriodEndIso(sub);
        }

        await admin
          .from("profiles")
          .update({
            stripe_customer_id: customer,
            subscription_status: subscriptionStatus,
            plan_type: session.metadata?.plan_key ?? null,
            current_period_end: periodEnd,
          })
          .eq("id", userId);
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
        if (!customerId) break;

        const { data: prof } = await admin
          .from("profiles")
          .select("id")
          .eq("stripe_customer_id", customerId)
          .maybeSingle();

        if (!prof) break;

        const periodEnd = subscriptionPeriodEndIso(sub);

        await admin
          .from("profiles")
          .update({
            subscription_status: sub.status,
            current_period_end: periodEnd,
            plan_type: sub.metadata?.plan_key ?? null,
          })
          .eq("id", prof.id);
        break;
      }
      default:
        break;
    }
  } catch (e) {
    console.error("[stripe] webhook handler", e);
    return new Response("Handler error", { status: 500 });
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
