import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';

// Set at build time: flutter build apk --dart-define=API_URL=https://your-server
const apiUrl = String.fromEnvironment('API_URL', defaultValue: 'http://10.0.2.2:3000');

class Api {
  static String? token;
  static Map<String, dynamic>? user;
  static Map<String, String> get _h => {if (token != null) 'authorization': 'Bearer $token'};

  static Future<dynamic> _handle(http.Response r) async {
    final body = r.body.isEmpty ? <String, dynamic>{} : jsonDecode(r.body);
    if (r.statusCode >= 400) {
      throw Exception(body is Map && body['error'] != null ? body['error'] : 'Request failed (${r.statusCode})');
    }
    return body;
  }

  static Future<dynamic> get(String p) async => _handle(await http.get(Uri.parse('$apiUrl/api$p'), headers: _h));

  static Future<dynamic> post(String p, Map body) async => _handle(await http.post(Uri.parse('$apiUrl/api$p'),
      headers: {..._h, 'content-type': 'application/json'}, body: jsonEncode(body)));

  static Future<dynamic> measure(File f, int patientId, int ruler) async {
    final req = http.MultipartRequest('POST', Uri.parse('$apiUrl/api/measure'))
      ..headers.addAll(_h)
      ..fields['patient_id'] = '$patientId'
      ..fields['mode'] = 'profile'
      ..fields['ruler_cm'] = '$ruler'
      ..files.add(await http.MultipartFile.fromPath('image', f.path));
    return _handle(await http.Response.fromStream(await req.send()));
  }
}

Color catColor(String? c) {
  switch (c) {
    case 'Low':
      return Colors.green;
    case 'Moderate':
      return Colors.amber.shade800;
    case 'High':
      return Colors.deepOrange;
    case 'Critical':
      return Colors.red;
    default:
      return Colors.grey;
  }
}

Widget pill(String c) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
    decoration: BoxDecoration(color: catColor(c), borderRadius: BorderRadius.circular(12)),
    child: Text(c, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600)));

void toast(BuildContext c, String m) => ScaffoldMessenger.of(c).showSnackBar(SnackBar(content: Text(m)));
String clean(Object e) => e.toString().replaceFirst('Exception: ', '');

void main() => runApp(const SmartACDApp());

class SmartACDApp extends StatelessWidget {
  const SmartACDApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
      title: 'SmartACD',
      theme: ThemeData(colorSchemeSeed: const Color(0xFF0E6B7D), useMaterial3: true),
      home: const LoginScreen());
}

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginState();
}

class _LoginState extends State<LoginScreen> {
  final email = TextEditingController(), pw = TextEditingController(), name = TextEditingController();
  final age = TextEditingController(), invite = TextEditingController();
  bool reg = false, busy = false;
  String role = 'patient', sex = 'F';

  Future<void> go() async {
    setState(() => busy = true);
    try {
      final d = await Api.post(reg ? '/auth/register' : '/auth/login', {
        'email': email.text.trim(),
        'password': pw.text,
        if (reg) ...{'name': name.text, 'age': int.tryParse(age.text), 'sex': sex, 'role': role, 'invite': invite.text},
      });
      Api.token = d['token'];
      Api.user = Map<String, dynamic>.from(d['user']);
      if (!mounted) return;
      Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const HomeScreen()));
      return;
    } catch (e) {
      if (mounted) toast(context, clean(e));
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: ListView(padding: const EdgeInsets.all(24), children: [
            const SizedBox(height: 40),
            Text('SmartACD', style: Theme.of(context).textTheme.headlineLarge),
            const Text('Smartphone ACD glaucoma screening'),
            const SizedBox(height: 24),
            TextField(controller: email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email')),
            TextField(controller: pw, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
            if (reg) ...[
              TextField(controller: name, decoration: const InputDecoration(labelText: 'Full name')),
              TextField(controller: age, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Age')),
              DropdownButton<String>(
                  value: sex,
                  items: const [DropdownMenuItem(value: 'F', child: Text('Female')), DropdownMenuItem(value: 'M', child: Text('Male'))],
                  onChanged: (v) => setState(() => sex = v!)),
              DropdownButton<String>(
                  value: role,
                  items: const [
                    DropdownMenuItem(value: 'patient', child: Text('Patient')),
                    DropdownMenuItem(value: 'doctor', child: Text('Doctor')),
                    DropdownMenuItem(value: 'admin', child: Text('Admin'))
                  ],
                  onChanged: (v) => setState(() => role = v!)),
              if (role != 'patient') TextField(controller: invite, decoration: const InputDecoration(labelText: 'Invite code')),
            ],
            const SizedBox(height: 16),
            FilledButton(onPressed: busy ? null : go, child: Text(reg ? 'Create account' : 'Log in')),
            TextButton(onPressed: () => setState(() => reg = !reg), child: Text(reg ? 'I have an account' : 'Register')),
          ]),
        ),
      );
}

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeState();
}

class _HomeState extends State<HomeScreen> {
  int tab = 0;
  bool get staff => Api.user!['role'] != 'patient';

  @override
  Widget build(BuildContext context) {
    final pages = <Widget>[const ScanTab(), const PatientsTab(), if (staff) const AlertsTab()];
    final items = <NavigationDestination>[
      const NavigationDestination(icon: Icon(Icons.camera_alt), label: 'Scan'),
      NavigationDestination(icon: const Icon(Icons.people), label: staff ? 'Patients' : 'My history'),
      if (staff) const NavigationDestination(icon: Icon(Icons.notifications), label: 'Alerts'),
    ];
    return Scaffold(
      appBar: AppBar(title: Text('SmartACD · ${Api.user!['name']}'), actions: [
        IconButton(
            icon: const Icon(Icons.logout),
            onPressed: () {
              Api.token = null;
              Api.user = null;
              Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const LoginScreen()));
            })
      ]),
      body: pages[tab],
      bottomNavigationBar: NavigationBar(selectedIndex: tab, onDestinationSelected: (i) => setState(() => tab = i), destinations: items),
    );
  }
}

class ScanTab extends StatefulWidget {
  const ScanTab({super.key});
  @override
  State<ScanTab> createState() => _ScanState();
}

class _ScanState extends State<ScanTab> {
  List patients = [];
  int? pid;
  String eye = 'OD';
  int ruler = 5;
  File? file;
  Map<String, dynamic>? res;
  bool busy = false;

  @override
  void initState() {
    super.initState();
    Api.get('/patients').then((d) {
      if (!mounted) return;
      setState(() {
        patients = d as List;
        if (patients.isNotEmpty) pid = patients[0]['id'] as int;
      });
    }).catchError((e) {
      if (mounted) toast(context, clean(e));
    });
  }

  Future<void> pick(ImageSource s) async {
    if (pid == null) {
      toast(context, 'Select a patient first');
      return;
    }
    final x = await ImagePicker().pickImage(source: s, maxWidth: 1600, imageQuality: 92);
    if (x == null) return;
    setState(() {
      file = File(x.path);
      res = null;
      busy = true;
    });
    try {
      final r = await Api.measure(file!, pid!, ruler);
      if (mounted) setState(() => res = Map<String, dynamic>.from(r));
    } catch (e) {
      if (mounted) toast(context, clean(e));
    }
    if (mounted) setState(() => busy = false);
  }

  Future<void> save() async {
    try {
      await Api.post('/scans', {'patient_id': pid, 'eye': eye, 'acd_mm': res!['acd_mm'], 'mode': res!['mode'], 'scale_source': res!['scale_source'], 'confidence': res!['confidence']});
      if (mounted) toast(context, 'Saved');
    } catch (e) {
      if (mounted) toast(context, clean(e));
    }
  }

  Widget dot(Map m, BoxConstraints k, Color col) => Positioned(
      left: (m['x'] as num) * k.maxWidth - 9,
      top: (m['y'] as num) * k.maxHeight - 9,
      child: Container(width: 18, height: 18, decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: col, width: 3))));

  @override
  Widget build(BuildContext context) {
    final r = res;
    final risk = r?['risk'];
    return ListView(padding: const EdgeInsets.all(16), children: [
      if (patients.isEmpty) const Text('No patients yet. Ask a doctor to add one, or register as a patient.'),
      if (patients.isNotEmpty)
        DropdownButton<int>(
            isExpanded: true,
            value: pid,
            items: [for (final p in patients) DropdownMenuItem<int>(value: p['id'] as int, child: Text('${p['name']} (${p['code']})'))],
            onChanged: (v) => setState(() => pid = v)),
      DropdownButton<String>(
          value: eye,
          items: const [DropdownMenuItem(value: 'OD', child: Text('Right eye (OD)')), DropdownMenuItem(value: 'OS', child: Text('Left eye (OS)'))],
          onChanged: (v) => setState(() => eye = v!)),
      DropdownButton<int>(
          value: ruler,
          items: const [DropdownMenuItem(value: 5, child: Text('Scale bar 5 cm')), DropdownMenuItem(value: 4, child: Text('Scale bar 4 cm'))],
          onChanged: (v) => setState(() => ruler = v!)),
      Row(children: [
        Expanded(child: FilledButton.icon(onPressed: busy ? null : () => pick(ImageSource.camera), icon: const Icon(Icons.camera_alt), label: const Text('Capture'))),
        const SizedBox(width: 8),
        Expanded(child: OutlinedButton.icon(onPressed: busy ? null : () => pick(ImageSource.gallery), icon: const Icon(Icons.photo), label: const Text('Upload'))),
      ]),
      if (busy) const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator())),
      if (file != null && r != null) ...[
        const SizedBox(height: 12),
        AspectRatio(
            aspectRatio: (r['width'] as num) / (r['height'] as num),
            child: LayoutBuilder(
                builder: (c, k) => Stack(children: [
                      Positioned.fill(child: Image.file(file!, fit: BoxFit.fill)),
                      dot(r['pupil'], k, Colors.greenAccent),
                      dot(r['apex'], k, Colors.redAccent),
                    ]))),
        const SizedBox(height: 8),
        Text('${((r['acd_mm'] as num) / 10).toStringAsFixed(2)} cm', style: Theme.of(context).textTheme.displaySmall),
        if (r['chord_mm'] != null) Text('Vertical chord: ${((r['chord_mm'] as num) / 10).toStringAsFixed(2)} cm'),
        if (r['note'] != null) Text('${r['note']}'),
        if (risk != null) Row(children: [pill(risk['cat']), const SizedBox(width: 8), Text('${risk['pct']}% risk')]),
        Text(r['scale_source'] == 'ruler' ? 'Scale from the ruler in the photo.' : 'Scale estimated (no ruler found): less accurate.'),
        if (r['confidence'] == 'low') const Text('Low confidence: retake the photo.', style: TextStyle(color: Colors.red)),
        const SizedBox(height: 8),
        FilledButton(onPressed: save, child: const Text('Save scan')),
      ],
    ]);
  }
}

class PatientsTab extends StatefulWidget {
  const PatientsTab({super.key});
  @override
  State<PatientsTab> createState() => _PatientsState();
}

class _PatientsState extends State<PatientsTab> {
  late Future<dynamic> f;
  @override
  void initState() {
    super.initState();
    f = Api.get('/patients');
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
      future: f,
      builder: (c, s) {
        if (s.hasError) return Center(child: Text(clean(s.error!)));
        if (!s.hasData) return const Center(child: CircularProgressIndicator());
        final l = s.data as List;
        if (l.isEmpty) return const Center(child: Text('No patients yet'));
        return RefreshIndicator(
            onRefresh: () async {
              setState(() {
                f = Api.get('/patients');
              });
              await f;
            },
            child: ListView(children: [
              for (final p in l)
                ListTile(
                    title: Text('${p['name']}'),
                    subtitle: Text('${p['code']} · age ${p['age'] ?? '-'}'),
                    trailing: p['last_scan'] == null
                        ? const Text('-')
                        : Column(mainAxisSize: MainAxisSize.min, children: [Text('${p['last_scan']['acd_mm']} mm'), pill(p['last_scan']['risk_cat'])]),
                    onTap: () => Navigator.of(c).push(MaterialPageRoute(builder: (_) => HistoryScreen(p as Map)))),
            ]));
      });
}

class HistoryScreen extends StatelessWidget {
  final Map p;
  const HistoryScreen(this.p, {super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
      appBar: AppBar(title: Text('${p['name']} · scan history')),
      body: FutureBuilder(
          future: Api.get('/patients/${p['id']}/scans'),
          builder: (c, s) {
            if (s.hasError) return Center(child: Text(clean(s.error!)));
            if (!s.hasData) return const Center(child: CircularProgressIndicator());
            final l = (s.data as List).reversed.toList();
            if (l.isEmpty) return const Center(child: Text('No scans yet'));
            return ListView(children: [
              for (final x in l)
                ListTile(
                    title: Text('${x['acd_mm']} mm · ${x['eye']}'),
                    subtitle: Text('${x['created_at']}'.substring(0, 10)),
                    trailing: Row(mainAxisSize: MainAxisSize.min, children: [pill(x['risk_cat']), const SizedBox(width: 6), Text('${x['risk_pct']}%')])),
            ]);
          }));
}

class AlertsTab extends StatefulWidget {
  const AlertsTab({super.key});
  @override
  State<AlertsTab> createState() => _AlertsState();
}

class _AlertsState extends State<AlertsTab> {
  late Future<dynamic> f;
  @override
  void initState() {
    super.initState();
    f = Api.get('/alerts');
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
      future: f,
      builder: (c, s) {
        if (s.hasError) return Center(child: Text(clean(s.error!)));
        if (!s.hasData) return const Center(child: CircularProgressIndicator());
        final l = s.data as List;
        if (l.isEmpty) return const Center(child: Text('No alerts'));
        return RefreshIndicator(
            onRefresh: () async {
              setState(() {
                f = Api.get('/alerts');
              });
              await f;
            },
            child: ListView(children: [
              for (final a in l)
                ListTile(
                    leading: Icon(Icons.notifications, color: a['is_read'] == true ? Colors.grey : Colors.red),
                    title: Text('${a['patient_name']} (${a['code']})'),
                    subtitle: Text('${a['message']}')),
            ]));
      });
}
