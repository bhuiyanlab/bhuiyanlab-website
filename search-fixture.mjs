import http from "node:http";
http
  .createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let data = [];
    if (url.pathname.endsWith("search_settings"))
      data = [
        {
          google: "test-token",
          bing: "BING123",
          profiles: "https://example.org/brand",
          overrides: {
            "managed-ecommerce": {
              title: "Demo shop title",
              description: "Demo description",
            },
          },
        },
      ];
    if (url.searchParams.get("active") === "eq.true") {
      if (url.pathname.endsWith("studio_offers"))
        data = [
          {
            id: "b",
            title: "Sample Desktop",
            description: "Windows license",
            platform: "Windows",
            price: 500,
          },
        ];
      if (
        url.pathname.endsWith("software_releases") &&
        url.searchParams.get("offer_id") === "is.null"
      )
        data = [
          {
            id: "a",
            title: "Sample Android",
            description: "Android software",
            platform: "Android",
            version: "1.2",
          },
        ];
    }
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    });
    res.end(JSON.stringify(data));
  })
  .listen(3811, "127.0.0.1");
