import { configureStore } from "@reduxjs/toolkit";
import uiReducer from "@/store/ui-slice";
import { baseApi } from "@/rtk/base-api";
import { updateFeedbackListener } from "@/store/update-feedback";

export const store = configureStore({
  reducer: {
    [baseApi.reducerPath]: baseApi.reducer,
    ui: uiReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().prepend(updateFeedbackListener.middleware).concat(baseApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
