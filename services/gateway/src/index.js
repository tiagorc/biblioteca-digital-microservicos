const express = require("express");
const axios = require("axios");
const path = require("path");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

const routes = {
  "/api/identity": process.env.IDENTITY_URL,
  "/api/catalog": process.env.CATALOG_URL,
  "/api/lending": process.env.LENDING_URL,
  "/api/engagement": process.env.ENGAGEMENT_URL,
  "/api/recommendation": process.env.RECOMMENDATION_URL,
  "/api/reporting": process.env.REPORTING_URL
};

app.get("/health", (_, res) => res.json({ status: "ok", service: "gateway" }));

for (const [prefix, target] of Object.entries(routes)) {
  app.use(prefix, async (req, res) => {
    try {
      const relativePath = req.originalUrl.slice(prefix.length) || "/";
      const response = await axios({
        method: req.method,
        url: `${target}${relativePath}`,
        data: req.body,
        headers: { authorization: req.headers.authorization || "" }
      });
      res.status(response.status).json(response.data);
    } catch (error) {
      const status = error.response?.status || 502;
      res.status(status).json(error.response?.data || { error: "Service unavailable" });
    }
  });
}

app.listen(process.env.PORT || 3000, () =>
  console.log(`Gateway listening on ${process.env.PORT || 3000}`)
);
