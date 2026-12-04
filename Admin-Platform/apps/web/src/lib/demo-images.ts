const UNSPLASH_HOST = "https://images.unsplash.com";

export function demoFoodImage(photoId: string, width = 1200) {
  return `${UNSPLASH_HOST}/photo-${photoId}?auto=format&fit=crop&w=${width}&q=82`;
}

export const demoImages = {
  biryani: demoFoodImage("1563379926898-05f4575a45d8"),
  biryaniClose: demoFoodImage("1633945274309-2c16c9682a8c"),
  burger: demoFoodImage("1568901346375-23c9450c58cd"),
  burgerStack: demoFoodImage("1550547660-d9450f859349"),
  chicken: demoFoodImage("1626082927389-6cd097cdc6ec"),
  coffee: demoFoodImage("1495474472287-4d71bcdd2085"),
  curry: demoFoodImage("1601050690117-94f5f6fa8bd7"),
  dessert: demoFoodImage("1551024601-bec78aea704b"),
  dosa: demoFoodImage("1668236543090-82eba5ee5976"),
  dumplings: demoFoodImage("1601050690597-df0568f70950"),
  healthy: demoFoodImage("1512621776951-a57141f2eefd"),
  indian: demoFoodImage("1606491956689-2ea866880c84"),
  juice: demoFoodImage("1600271886742-f049cd451bba"),
  noodles: demoFoodImage("1569718212165-3a8278d5f624"),
  pasta: demoFoodImage("1473093295043-cdd812d0e601"),
  pizza: demoFoodImage("1579751626657-72bc17010498"),
  pizzaOven: demoFoodImage("1565299624946-b28f40a0ae38"),
  salad: demoFoodImage("1546793665-c74683f339c1"),
  sushi: demoFoodImage("1579871494447-9811cf80d66c"),
  tacos: demoFoodImage("1555939594-58d7cb561ad1"),
} as const;

export const demoImageFallback = demoImages.indian;
