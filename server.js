const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const bcrypt = require("bcrypt");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// koneksi ke database
process.on("uncaughtException", (err) => {
  console.error("Terjadi error tidak terduga:", err);
});
const db = mysql.createConnection({
  host: "localhost",
  user: "root",   // ganti sesuai user MySQL
  password: "",   // ganti sesuai password
  database: "bcp_online"
});

db.connect(err => {
  if (err) {
    console.error("Koneksi database gagal:", err);
    process.exit(1);
  }
  console.log("✅ Database terhubung");
});

// GET semua pekerjaan
app.get("/api/pekerjaan", (req, res) => {
  db.query("SELECT * FROM pekerjaan", (err, result) => {
    if (err) return res.status(500).json({ error: err });
    res.json(result);
  });
});

// POST tambah pekerjaan
app.post("/api/pekerjaan", (req, res) => {
  const { nama_pekerjaan, tanggal } = req.body;
  if (!nama_pekerjaan || !tanggal) {
    return res.status(400).json({ error: "Nama pekerjaan dan tanggal wajib diisi" });
  }

  db.query(
    "INSERT INTO pekerjaan (nama_pekerjaan, tanggal) VALUES (?, ?)",
    [nama_pekerjaan, tanggal],
    (err, result) => {
      if (err) return res.status(500).json({ error: err });
      res.json({ message: "Berhasil tambah pekerjaan", id: result.insertId });
    }
  );
});

// PUT update pekerjaan
app.put("/api/pekerjaan/:id", (req, res) => {
  const { id } = req.params;
  const { nama_pekerjaan, tanggal } = req.body;

  if (!nama_pekerjaan || !tanggal) {
    return res.status(400).json({ error: "Nama pekerjaan dan tanggal wajib diisi" });
  }

  const sql = "UPDATE pekerjaan SET nama_pekerjaan = ?, tanggal = ? WHERE id = ?";
  db.query(sql, [nama_pekerjaan, tanggal, id], (err, result) => {
    if (err) {
      console.error("Error update:", err);
      return res.status(500).json({ error: "Gagal update data" });
    }
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Data tidak ditemukan" });
    }
    res.json({ message: "✅ Data berhasil diupdate" });
  });
});

// DELETE hapus pekerjaan
app.delete("/api/pekerjaan/:id", (req, res) => {
  const id = req.params.id;
  db.query("DELETE FROM pekerjaan WHERE id = ?", [id], (err, result) => {
    if (err) return res.status(500).json({ error: err });
    res.json({ message: "Berhasil hapus pekerjaan" });
  });
});

app.post("/api/registrasi", async (req, res) => {
  console.log("Data diterima:", req.body); 
  const { username, password } = req.body;
  const hashed = await bcrypt.hash(password, 10);

  db.query("INSERT INTO users (username, password) VALUES (?, ?)", [username, hashed], (err) => {
    if (err) {
      if (err.code === "ER_DUP_ENTRY") return res.status(400).json({ message: "Username sudah terdaftar" });
      return res.status(500).json({ message: "Gagal daftar" });
    }
    res.json({ message: "Pendaftaran berhasil!" });
  });
});

// === CRUD PEKERJAAN PER USER ===
app.get("/api/pekerjaan/:username", (req, res) => {
  const { username } = req.params;
  db.query(`CREATE TABLE IF NOT EXISTS pekerjaan_${username} (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nama_pekerjaan VARCHAR(255),
    tanggal DATE
  )`);

  db.query(`SELECT * FROM pekerjaan_${username}`, (err, result) => {
    if (err) return res.status(500).json(err);
    res.json(result);
  });
});

app.post("/api/pekerjaan/:username", (req, res) => {
  const { username } = req.params;
  const { nama_pekerjaan, tanggal } = req.body;
  db.query(`INSERT INTO pekerjaan_${username} (nama_pekerjaan, tanggal) VALUES (?, ?)`, [nama_pekerjaan, tanggal], (err) => {
    if (err) return res.status(500).json(err);
    res.sendStatus(200);
  });
});

app.put("/api/pekerjaan/:username/:id", (req, res) => {
  const { username, id } = req.params;
  const { nama_pekerjaan, tanggal } = req.body;
  db.query(`UPDATE pekerjaan_${username} SET nama_pekerjaan=?, tanggal=? WHERE id=?`, [nama_pekerjaan, tanggal, id], (err) => {
    if (err) return res.status(500).json(err);
    res.sendStatus(200);
  });
});

app.delete("/api/pekerjaan/:username/:id", (req, res) => {
  const { username, id } = req.params;
  db.query(`DELETE FROM pekerjaan_${username} WHERE id=?`, [id], (err) => {
    if (err) return res.status(500).json(err);
    res.sendStatus(200);
  });
});

app.post("/login", async (req, res) => {
  const { username, password } = req.body;
  const sql = "SELECT * FROM users WHERE username = ?";
  db.query(sql, [username], async (err, result) => {
    if (err) return res.status(500).json({ message: "Error server" });
    if (result.length === 0)
      return res.status(401).json({ message: "User tidak ditemukan" });

    const user = result[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ message: "Password salah" });

    res.json({ message: "Login berhasil", username: user.username });
  });
});

app.listen(3000, () => {
  console.log("🚀 Server berjalan di http://localhost:3000");
});
