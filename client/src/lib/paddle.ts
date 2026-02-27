import { useToast } from "@/hooks/use-toast";

let paddleInitialized = false;

export const initializePaddle = async () => {
  if (paddleInitialized) return;

  const clientToken = import.meta.env.VITE_PADDLE_CLIENT_TOKEN;
  if (!clientToken) {
    console.warn("Paddle Client Token not found in environment variables");
    return;
  }

  // Check if Paddle is available or wait for it
  let attempts = 0;
  const maxAttempts = 10;

  const checkPaddle = setInterval(() => {
    // @ts-ignore
    if (window.Paddle) {
      clearInterval(checkPaddle);
      console.log("Initializing Paddle...");

      try {
        // @ts-ignore
        window.Paddle.Environment.set(import.meta.env.PROD ? 'production' : 'sandbox');
        // @ts-ignore
        window.Paddle.Initialize({
          token: clientToken,
          eventCallback: function (data: any) {
            console.log('Paddle Event:', data);
          }
        });
        paddleInitialized = true;
        console.log("Paddle initialized successfully");
      } catch (error) {
        console.error("Error initializing Paddle:", error);
      }
    } else {
      attempts++;
      if (attempts >= maxAttempts) {
        clearInterval(checkPaddle);
        console.error("Paddle script not loaded after waiting. Check connection and CSP settings.");
      }
    }
  }, 500); // Check every 500ms
};

export const openCheckout = (priceId: string, email?: string, userId?: string) => {
  // @ts-ignore
  if (!window.Paddle) {
    console.error("Paddle not initialized when attempting to open checkout");
    return;
  }

  const customData = userId ? { userId } : {};

  // @ts-ignore
  window.Paddle.Checkout.open({
    settings: {
      displayMode: "overlay",
      theme: "light",
      // Force Paddle to recognize a checkout URL in case dashboard settings haven't propagated
      checkout: { url: "https://fyll.cc" }
    },
    items: [{ priceId, quantity: 1 }],
    customer: { email },
    customData,
    successCallback: (data: any) => {
      console.log('Checkout Success:', data);
      window.location.reload(); // Refresh to update subscription status
    },
    closeCallback: () => {
      console.log('Checkout Closed');
    }
  });
};
