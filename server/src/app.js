import cors from "cors";
import express from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";

import { openapi } from "./config/openapi.js";
import { errorHandler, routeNotFound } from "./middleware/errorHandler.js";
import routes from "./routes/index.js";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "100kb" }));

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(openapi));
app.get("/", (req, res) => res.redirect("/api-docs"));

app.use("/api", routes);

app.use(routeNotFound);
app.use(errorHandler);

export default app;
