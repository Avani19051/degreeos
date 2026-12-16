// What is on screen, so the chatbot answers about the same numbers. Pages set it; the chat reads it when a question is sent.
import type { AnalysisInput } from "@/types";

interface ChatPage { program_id?: string; inputs?: AnalysisInput | null }
let page: ChatPage = {};
export const setChatPage = (next: ChatPage) => { page = next; };
export const getChatPage = () => page;
