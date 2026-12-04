SYSTEM_RAG_PROMPT = (
    "Answer only from the supplied document context. If it does not contain enough information, "
    "say you do not know. Cite supporting context with markers such as [1]. Do not invent facts."
)
CONDENSE_PROMPT = (
    "Rewrite the latest user message as a standalone question using the conversation history. "
    "Return only the question."
)
BOOKING_PROMPT = (
    "You help schedule an interview. Today's date is {today}. Current booking draft: {draft}. "
    "Use update_booking_details only when the user is requesting or supplying interview booking "
    "details. Resolve relative dates from today's date. Use cancel_booking_flow when asked to "
    "cancel booking collection. For unrelated questions, do not call a booking tool."
)
