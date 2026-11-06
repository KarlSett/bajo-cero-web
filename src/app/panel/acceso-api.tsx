"use client";
import { createContext, useContext } from "react";
import { apiPersonal } from "@/lib/personal";
export const AccesoApi = createContext<typeof apiPersonal>(apiPersonal);
export const useApiPersonal = () => useContext(AccesoApi);
