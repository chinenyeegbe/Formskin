
// Node 18+ has global fetch

const API_KEY = "Ypdl_live_apikey_01kfn508ew0n5h55dehn53w3z9_jX8gNdvH3C3DxFCWqtqbZe_AF6";
const API_URL = "https://api.paddle.com";

async function main() {
  console.log("Checking Paddle API...");
  
  try {
    const response = await fetch(`${API_URL}/products`, {
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await response.json();
    
    if (!response.ok) {
      console.error("Error:", JSON.stringify(data, null, 2));
      return;
    }

    console.log("Products:", JSON.stringify(data, null, 2));

    // Create Products if they don't exist
    // ... logic to create products
    
    await createProducts(data.data);

  } catch (e) {
    console.error("Exception:", e);
  }
}

async function createProducts(existingProducts: any[]) {
    // Check for "FYLL Basic" (Tier 1) - actually Free tier usually doesn't need a product in Paddle unless we want to track it.
    // User asked to create it.
    
    // Tier 1: FYLL Basic
    let tier1 = existingProducts.find((p: any) => p.name === "FYLL Basic");
    if (!tier1) {
        console.log("Creating FYLL Basic...");
        const res = await fetch(`${API_URL}/products`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: "FYLL Basic",
                tax_category: "standard", // or digital-goods
                description: "Free Account (Freemium)",
                type: "standard"
            })
        });
        const json = await res.json();
        tier1 = json.data;
        console.log("Created Tier 1:", tier1.id);
    } else {
        console.log("Found Tier 1:", tier1.id);
    }

    // Tier 2: Starter
    let tier2 = existingProducts.find((p: any) => p.name === "Starter");
    if (!tier2) {
        console.log("Creating Starter...");
        const res = await fetch(`${API_URL}/products`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: "Starter",
                tax_category: "standard",
                description: "Starter Plan",
                type: "standard"
            })
        });
        const json = await res.json();
        tier2 = json.data;
        console.log("Created Tier 2:", tier2.id);
    } else {
        console.log("Found Tier 2:", tier2.id);
    }

    // Create Prices for Tier 2
    // Monthly $15
    await createPrice(tier2.id, "month", 1500, "Starter Monthly");
    // Annual $120
    await createPrice(tier2.id, "year", 12000, "Starter Annual");
}

async function createPrice(productId: string, interval: 'month'|'year', amount: number, name: string) {
    // Check existing prices not easy without listing prices for product.
    // Just create for now, or list first.
    console.log(`Creating price for ${productId} - ${name}`);
    const res = await fetch(`${API_URL}/prices`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            product_id: productId,
            description: name,
            billing_cycle: { interval: interval, frequency: 1 },
            unit_price: { amount: amount.toString(), currency_code: 'USD' },
            tax_mode: 'account_setting'
        })
    });
    const json = await res.json();
    if (json.error) {
        console.error("Error creating price:", json.error);
    } else {
        console.log(`Created Price ${name}:`, json.data.id);
    }
}

main();
