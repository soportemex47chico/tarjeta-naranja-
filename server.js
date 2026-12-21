const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/banregio';

mongoose.connect(MONGO_URI).then(() => {
  console.log('Conectado a MongoDB');
  crearUsuarioDemo();
}).catch((err) => {
  console.error('Error conectando a MongoDB:', err.message);
});

const UsuarioSchema = new mongoose.Schema({
  usuario: { type: String, required: true, unique: true },
  password: { type: String, required: true }
});
const Usuario = mongoose.model('Usuario', UsuarioSchema);

const RegistroSchema = new mongoose.Schema({
  usuario: String,
  servicio: { type: String, default: 'Uber Eats' },
  monto: { type: String, default: '$396.00 MXN' },
  folio: { type: String, unique: true },
  token: String,
  estado: { type: String, default: 'Pendiente' },
  fecha: { type: Date, default: Date.now }
});
const Registro = mongoose.model('Registro', RegistroSchema);

function generarFolio() {
  return 'BR-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
}

async function crearUsuarioDemo() {
  const existe = await Usuario.findOne({ usuario: 'admin' });
  if (!existe) {
    await Usuario.create({ usuario: 'admin', password: '123456' });
    console.log('Usuario demo creado');
  }
}

app.post('/api/login', async (req, res) => {
  const { usuario, password } = req.body;
  const user = await Usuario.findOne({ usuario });
  if (!user || user.password !== password) {
    return res.status(401).json({ ok: false, mensaje: 'Credenciales invalidas' });
  }
  const folio = generarFolio();
  const registro = await Registro.create({ usuario, folio, estado: 'En validacion' });
  res.json({ ok: true, folio, registroId: registro._id });
});

app.post('/api/confirmar', async (req, res) => {
  const { registroId, token } = req.body;
  const registro = await Registro.findById(registroId);
  if (!registro) {
    return res.status(404).json({ ok: false, mensaje: 'Registro no encontrado' });
  }
  registro.token = token;
  registro.estado = 'Completado';
  await registro.save();
  res.json({ ok: true, folio: registro.folio });
});

app.get('/api/registros', async (req, res) => {
  const registros = await Registro.find().sort({ fecha: -1 });
  res.json(registros);
});
app.get('/admin', (req, res) => {
  res.send('<!doctype html><html><body style="font-family:sans-serif;background:#FF6B00;padding:20px"><h1 style="color:white">Panel Admin - Banregio</h1><table style="width:100%;border-collapse:collapse;background:white;border-radius:12px"><thead><tr><th style="background:#FF6B00;color:white;padding:12px">Fecha</th><th>Usuario</th><th>Servicio</th><th>Monto</th><th>Folio</th><th>Token</th><th>Estado</th></tr></thead><tbody id="cuerpo"></tbody></table><script>async function cargar(){const r=await fetch("/api/registros");const d=await r.json();document.getElementById("cuerpo").innerHTML=d.map(x=>"<tr><td>"+new Date(x.fecha).toLocaleString()+"</td><td>"+(x.usuario||"-")+"</td><td>"+x.servicio+"</td><td>"+x.monto+"</td><td><b>"+x.folio+"</b></td><td>"+(x.token||"-")+"</td><td>"+x.estado+"</td></tr>").join("")}cargar()</script></body></html>');
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log('Servidor corriendo en http://localhost:' + PORT);
  console.log('Panel admin: http://localhost:' + PORT + '/admin');
});
