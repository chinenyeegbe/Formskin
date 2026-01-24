import { useToast } from "@/hooks/use-toast";

let paddleInitialized = false;

export const initializePaddle = async () => {
  if (paddleInitialized) return;

  const clientToken = import.meta.env.VITE_PADDLE_CLIENT_TOKEN;
  if (!clientToken) {
    console.warn("Paddle Client Token not found in environment variables");
    return;
  }

  // @ts-ignore
  if (window.Paddle) {
    console.log("Initializing Paddle...");
    // @ts-ignore
    window.Paddle.Environment.set(import.meta.env.PROD ? 'production' : 'sandbox');
    // @ts-ignore
    window.Paddle.Initialize({ 
      token: clientToken,
      eventCallback: function(data: any) {
        console.log('Paddle Event:', data);
      }
    });
    paddleInitialized = true;
    console.log("Paddle initialized successfully");
  } else {
    console.error("Paddle script not loaded. Check if the CDN link in index.html is correct and not blocked.");
  }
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
