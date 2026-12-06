using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using System;
using System.Net.Http;
using System.Text;

namespace SmartAttendance_API.DAL
{
    public static class BlockchainClient
    {
        private static readonly string NodeBaseUrl = "http://127.0.0.1:5001";
        private static readonly HttpClient Client = new HttpClient
        {
            Timeout = TimeSpan.FromSeconds(3)
        };

        /// <summary>
        /// Sends an attendance transaction (MARK or UPDATE) to the local P2P Blockchain Node,
        /// which mines a block and broadcasts it to all peer laptops.
        /// Fails gracefully if the Node.js process is not running.
        /// </summary>
        public static JObject AddBlock(object payload)
        {
            try
            {
                string json = JsonConvert.SerializeObject(new { data = payload });
                var content = new StringContent(json, Encoding.UTF8, "application/json");
                var resp = Client.PostAsync($"{NodeBaseUrl}/add-block", content).GetAwaiter().GetResult();
                string respText = resp.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                if (resp.IsSuccessStatusCode && !string.IsNullOrWhiteSpace(respText))
                {
                    return JObject.Parse(respText);
                }
            }
            catch
            {
                // Keep SQL attendance working even if P2P node is offline
            }
            return null;
        }

        public static JObject GetChain()
        {
            try
            {
                var resp = Client.GetAsync($"{NodeBaseUrl}/chain").GetAwaiter().GetResult();
                string respText = resp.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                if (resp.IsSuccessStatusCode && !string.IsNullOrWhiteSpace(respText))
                {
                    return JObject.Parse(respText);
                }
            }
            catch { }
            return null;
        }

        public static JObject VerifyChain()
        {
            try
            {
                var resp = Client.GetAsync($"{NodeBaseUrl}/verify").GetAwaiter().GetResult();
                string respText = resp.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                if (resp.IsSuccessStatusCode && !string.IsNullOrWhiteSpace(respText))
                {
                    return JObject.Parse(respText);
                }
            }
            catch { }
            return null;
        }
    }
}

