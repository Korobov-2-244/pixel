const CONTRACT_ADDRESS = "0xF9abA79D63566B9E075d3787988F8E5158d35CD9";

const ABI = [
  "function paint(uint8 x, uint8 y, uint8 color) public payable",
  "function getPixel(uint8 x, uint8 y) public view returns (uint8 color, uint256 currentBid, address lastPainter)",
  "event PixelPainted(uint8 indexed x, uint8 indexed y, uint8 color, address indexed painter, uint256 bid)"
];

let provider, signer, contract, account;
let selectedColor = 1; // по умолчанию красный

const gridEl = document.getElementById("grid");
const connectBtn = document.getElementById("connectBtn");
const accountDisplay = document.getElementById("accountDisplay");
const statusEl = document.getElementById("status");

document.querySelectorAll(".color-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".color-btn").forEach(b => b.classList.remove("selected"));
    btn.classList.add("selected");
    selectedColor = parseInt(btn.dataset.color);
  });
});

connectBtn.onclick = async () => {
  if (!window.ethereum) return alert("Установите MetaMask!");

  try {
    provider = new ethers.BrowserProvider(window.ethereum);
    await provider.send("eth_requestAccounts", []);
    signer = await provider.getSigner();
    account = await signer.getAddress();
    contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);

    connectBtn.innerText = "Подключено";
    connectBtn.disabled = true;
    accountDisplay.innerText = `Аккаунт: ${account.slice(0,6)}...${account.slice(-4)}`;

    await loadGrid();
    listenForEvents();
  } catch (err) {
    alert("Ошибка: " + err.message);
  }
};

function createGrid() {
  gridEl.innerHTML = "";
  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 20; x++) {
      const pixel = document.createElement("div");
      pixel.className = "pixel";
      pixel.dataset.x = x;
      pixel.dataset.y = y;
      pixel.addEventListener("click", () => paintPixel(x, y));
      gridEl.appendChild(pixel);
    }
  }
}

async function loadGrid() {
  createGrid();
  statusEl.innerText = "Загрузка пикселей...";

  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 20; x++) {
      try {
        const [color] = await contract.getPixel(x, y);
        const pixelEl = gridEl.children[y * 20 + x];
        setPixelColor(pixelEl, color);
      } catch (e) {
        console.error(e);
      }
    }
  }
  statusEl.innerText = "Готово! Кликай и крась за ETH";
}

function setPixelColor(pixelEl, color) {
  const colors = {
    0: "#222",     // None
    1: "#ff4444",  // Red
    2: "#ffff44",  // Yellow
    3: "#44ff44",  // Green
    4: "#4444ff"   // Blue
  };
  pixelEl.style.backgroundColor = colors[color] || "#222";
}

async function paintPixel(x, y) {
  if (!contract) return alert("Сначала подключите MetaMask!");

  try {
    const [currentColor, currentBid] = await contract.getPixel(x, y);

    const minBid = currentBid === 0n 
      ? ethers.parseEther("0.001") 
      : currentBid + ethers.parseEther("0.0001");

    statusEl.innerText = `Подтвердите транзакцию (~${ethers.formatEther(minBid)} ETH)...`;

    const tx = await contract.paint(x, y, selectedColor, { value: minBid });
    await tx.wait();

    statusEl.innerText = "Пиксель покрашен!";
    setPixelColor(gridEl.children[y * 20 + x], selectedColor);
  } catch (err) {
    console.error(err);
    statusEl.innerText = "Ошибка: " + (err.reason || err.message);
  }
}

function listenForEvents() {
  contract.on("PixelPainted", (x, y, color) => {
    const pixelEl = gridEl.children[y * 20 + x];
    if (pixelEl) setPixelColor(pixelEl, color);
  });
}

// Инициализация
createGrid();
document.querySelector(".color-btn").classList.add("selected");