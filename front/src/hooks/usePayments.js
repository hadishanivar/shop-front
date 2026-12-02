import { getAllPayments, getOnePayment } from "@/services/paymentService";
import { useQuery } from "@tanstack/react-query";

export const useGetPayments = () =>
  useQuery({ queryKey: ["payments"], queryFn: getAllPayments, retry: false });

export const useGetPaymentById = (id) =>
  useQuery({
    queryKey: ["payment", id],
    queryFn: () => getOnePayment(id),
    retry: false,
  });
