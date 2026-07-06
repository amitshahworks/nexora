"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const path_1 = __importDefault(require("path"));
const error_middleware_1 = require("./middlewares/error.middleware");
const organization_routes_1 = __importDefault(require("./modules/organization/organization.routes"));
const auth_routes_1 = __importDefault(require("./modules/auth/auth.routes"));
const user_routes_1 = __importDefault(require("./modules/user/user.routes"));
const lead_routes_1 = __importDefault(require("./modules/lead/lead.routes"));
const followup_routes_1 = __importDefault(require("./modules/followup/followup.routes"));
const dashboard_routes_1 = __importDefault(require("./modules/dashboard/dashboard.routes"));
const notification_routes_1 = __importDefault(require("./modules/notification/notification.routes"));
const document_routes_1 = __importDefault(require("./modules/document/document.routes"));
const cors_1 = __importDefault(require("cors"));
const app = (0, express_1.default)();
app.use((0, cors_1.default)({
    origin: "http://localhost:5173",
    credentials: true,
}));
app.use(express_1.default.json());
app.use(express_1.default.urlencoded({ extended: true }));
app.get("/health", (_req, res) => {
    res.status(200).json({
        success: true,
        message: "NEXORA API Running",
    });
});
app.use("/uploads", express_1.default.static(path_1.default.join(process.cwd(), "uploads")));
app.use("/api", document_routes_1.default);
app.use("/api/auth", auth_routes_1.default);
app.use("/api/organizations", organization_routes_1.default);
app.use("/api/users", user_routes_1.default);
app.use("/api/leads", lead_routes_1.default);
app.use("/api/followups", followup_routes_1.default);
app.use("/api/dashboard", dashboard_routes_1.default);
app.use("/api/notifications", notification_routes_1.default);
app.use(error_middleware_1.errorMiddleware);
exports.default = app;
//# sourceMappingURL=app.js.map