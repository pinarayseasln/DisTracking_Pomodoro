const modal = document.getElementById("authRequiredModal");
const closeButton = document.getElementById("authRequiredClose");
const googleButton = document.getElementById("authGoogleButton");

export function showAuthRequired() {
    if (!modal) return;
    modal.hidden = false;
    document.body.classList.add("auth-modal-open");
    closeButton?.focus();
}
export function hideAuthRequired() {
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove("auth-modal-open");
}
document.addEventListener("auth:required", showAuthRequired);
closeButton?.addEventListener("click", hideAuthRequired);
modal?.addEventListener("click", event => {
    if (event.target === modal) hideAuthRequired();
});
document.addEventListener("keydown", event => {
    if (event.key === "Escape" && modal && !modal.hidden) hideAuthRequired();
});
googleButton?.addEventListener("click", () => { window.location.href = "/auth/google"; });
