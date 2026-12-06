# Smart Attendance P2P Blockchain Node

## 4 Laptops par Setup Karne ka Tarika

1. **Same Wi-Fi** par chaaron laptops connect karein.
2. Har laptop ka IP check karein (`ipconfig` in Command Prompt), maslan:
   - Laptop 1 (Main API): `192.168.1.10`
   - Laptop 2: `192.168.1.11`
   - Laptop 3: `192.168.1.12`
   - Laptop 4: `192.168.1.13`
3. Ye `blockchain-node` folder baqi 3 laptops par copy karein.
4. Har laptop par `config.json` edit karein:
   - `nodeName`: `"Laptop-2"` (har laptop par alag naam)
   - `peers`: baqi 3 laptops ke URLs likhein, maslan Laptop 1 par:
     ```json
     "peers": [
       "http://192.168.1.11:5001",
       "http://192.168.1.12:5001",
       "http://192.168.1.13:5001"
     ]
     ```
5. Har laptop par `start-node.bat` double-click karein (ya terminal mein `node blockchain-node.js` chalayein).
6. Kisi bhi laptop ke browser mein `http://localhost:5001` khol kar **Live Blockchain Explorer** dekh sakte hain!

