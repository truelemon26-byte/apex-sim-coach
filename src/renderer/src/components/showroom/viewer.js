// Reconstructed from installer (3) showroom viewer. Setup, decals, alloys and the studio sidebar match that build.
import { PMREMGenerator, WebGLRenderer, Group, BufferAttribute, Scene, LinearFilter, Box3, SphereGeometry, Vector2, Matrix3, MathUtils, Vector3, HemisphereLight, DataTexture, ClampToEdgeWrapping, MeshBasicMaterial, BoxGeometry, DirectionalLight, BufferGeometry, CatmullRomCurve3, PerspectiveCamera, Matrix4, CircleGeometry, PlaneGeometry, Mesh, MeshPhysicalMaterial, LatheGeometry, Color, Float32BufferAttribute, RepeatWrapping, RingGeometry, Raycaster, LinearMipmapLinearFilter, CylinderGeometry, MirroredRepeatWrapping, MeshStandardMaterial, Euler, Texture, CanvasTexture, TextureLoader, Quaternion, TubeGeometry, SRGBColorSpace } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { lookup, equipped, changeLook, demoProfile, catalog } from './upgrades.js'
import { defaultCarSetup, TYRE_PRESETS, normaliseCarSetup } from '../../../../shared/career/carSetup'
import { recCars } from '../../../../shared/career/recommended'
import './studio.css'
import circuit_default from './assets/circuit.jpg'
import basalt_default from './assets/basalt.jpg'
import basalt_normal_default from './assets/basalt-normal.jpg'
import basalt_rough_default from './assets/basalt-rough.jpg'
import LicensePlate_default from './assets/LicensePlate.ttf'
import halfords_default from '../../assets/logos/halfords.svg'
import demon_default from '../../assets/logos/demon.png'
import brembo_default from '../../assets/logos/brembo.svg'
import sparco_default from '../../assets/logos/sparco.png'
import shell_default from '../../assets/logos/shell.png'
import michelin_default from '../../assets/logos/michelin.svg'
import monster_default from '../../assets/logos/monster.webp'
import bbs_default$1 from '../../assets/logos/alloy-brands/decals/bbs.png'
import oz_racing_default$1 from '../../assets/logos/alloy-brands/decals/oz-racing.png'
import volk_racing_default$1 from '../../assets/logos/alloy-brands/decals/volk-racing.png'
import rotiform_default$1 from '../../assets/logos/alloy-brands/decals/rotiform.png'
import yokohama_default$1 from '../../assets/logos/alloy-brands/decals/yokohama.png'
import vossen_default$1 from '../../assets/logos/alloy-brands/decals/vossen.png'
import bmw_m_default$1 from '../../assets/logos/alloy-brands/decals/bmw-m.png'
import subaru_sti_default$1 from '../../assets/logos/alloy-brands/decals/subaru-sti.png'
import volkswagen_default$1 from '../../assets/logos/alloy-brands/decals/volkswagen.png'
import tsw_default$1 from '../../assets/logos/alloy-brands/decals/tsw.png'
import bmw_826m_default from '../../assets/alloys3d/bmw-826m.glb?url'
import bmw_826m_thumb_default from '../../assets/alloys3d/bmw-826m-thumb.png'
import subaru_sti_5spoke_default from '../../assets/alloys3d/subaru-sti-5spoke.glb?url'
import subaru_sti_5spoke_thumb_default from '../../assets/alloys3d/subaru-sti-5spoke-thumb.png'
import vw_estoril_default from '../../assets/alloys3d/vw-estoril.glb?url'
import vw_estoril_thumb_default from '../../assets/alloys3d/vw-estoril-thumb.png'
import oz_rally_racing_default from '../../assets/alloys3d/oz-rally-racing.glb?url'
import oz_rally_racing_thumb_default from '../../assets/alloys3d/oz-rally-racing-thumb.png'
import oz_superturismo_lm_default from '../../assets/alloys3d/oz-superturismo-lm.glb?url'
import oz_superturismo_lm_thumb_default from '../../assets/alloys3d/oz-superturismo-lm-thumb.png'
import oz_ultraleggera_hlt_default from '../../assets/alloys3d/oz-ultraleggera-hlt.glb?url'
import oz_ultraleggera_hlt_thumb_default from '../../assets/alloys3d/oz-ultraleggera-hlt-thumb.png'
import oz_leggera_hlt_default from '../../assets/alloys3d/oz-leggera-hlt.glb?url'
import oz_leggera_hlt_thumb_default from '../../assets/alloys3d/oz-leggera-hlt-thumb.png'
import oz_superturismo_evo_default from '../../assets/alloys3d/oz-superturismo-evo.glb?url'
import oz_superturismo_evo_thumb_default from '../../assets/alloys3d/oz-superturismo-evo-thumb.png'
import oz_formula_hlt_default from '../../assets/alloys3d/oz-formula-hlt.glb?url'
import oz_formula_hlt_thumb_default from '../../assets/alloys3d/oz-formula-hlt-thumb.png'
import bbs_lm_default from '../../assets/alloys3d/bbs-lm.glb?url'
import bbs_lm_thumb_default from '../../assets/alloys3d/bbs-lm-thumb.png'
import volk_te037_default from '../../assets/alloys3d/volk-te037.glb?url'
import volk_te037_thumb_default from '../../assets/alloys3d/volk-te037-thumb.png'
import rotiform_six_default from '../../assets/alloys3d/rotiform-six.glb?url'
import rotiform_six_thumb_default from '../../assets/alloys3d/rotiform-six-thumb.png'
import yokohama_avs_5_default from '../../assets/alloys3d/yokohama-avs-5.glb?url'
import yokohama_avs_5_thumb_default from '../../assets/alloys3d/yokohama-avs-5-thumb.png'
import vossen_lc109t_default from '../../assets/alloys3d/vossen-lc109t.glb?url'
import vossen_lc109t_thumb_default from '../../assets/alloys3d/vossen-lc109t-thumb.png'
import tsw_sebring_default from '../../assets/alloys3d/tsw-sebring.glb?url'
import tsw_sebring_thumb_default from '../../assets/alloys3d/tsw-sebring-thumb.png'
import bbs_e07_default from '../../assets/alloys3d/bbs-e07.glb?url'
import bbs_e07_thumb_default from '../../assets/alloys3d/bbs-e07-thumb.png'
import bbs_super_rs_default from '../../assets/alloys3d/bbs-super-rs.glb?url'
import bbs_super_rs_thumb_default from '../../assets/alloys3d/bbs-super-rs-thumb.png'
import bbs_ch_r_default from '../../assets/alloys3d/bbs-ch-r.glb?url'
import bbs_ch_r_thumb_default from '../../assets/alloys3d/bbs-ch-r-thumb.png'
import bbs_fi_r_default from '../../assets/alloys3d/bbs-fi-r.glb?url'
import bbs_fi_r_thumb_default from '../../assets/alloys3d/bbs-fi-r-thumb.png'
import bbs_ci_r_default from '../../assets/alloys3d/bbs-ci-r.glb?url'
import bbs_ci_r_thumb_default from '../../assets/alloys3d/bbs-ci-r-thumb.png'
import oz_racing_default from '../../assets/logos/alloy-brands/oz-racing.png'
import bbs_default from '../../assets/logos/alloy-brands/bbs.png'
import volk_racing_default from '../../assets/logos/alloy-brands/volk-racing.png'
import rotiform_default from '../../assets/logos/alloy-brands/rotiform.png'
import yokohama_default from '../../assets/logos/alloy-brands/yokohama.png'
import vossen_default from '../../assets/logos/alloy-brands/vossen.png'
import bmw_m_default from '../../assets/logos/alloy-brands/bmw-m.png'
import subaru_sti_default from '../../assets/logos/alloy-brands/subaru-sti.png'
import volkswagen_default from '../../assets/logos/alloy-brands/volkswagen.png'
import tsw_default from '../../assets/logos/alloy-brands/tsw.png'

import fox_five_double_spoke_default from '../../assets/alloys3d/fox-five-double-spoke.glb?url'
import fox_five_double_spoke_thumb_default from '../../assets/alloys3d/fox-five-double-spoke-thumb.png'
import fox_multi_spoke_default from '../../assets/alloys3d/fox-multi-spoke.glb?url'
import fox_multi_spoke_thumb_default from '../../assets/alloys3d/fox-multi-spoke-thumb.png'
import fox_black_red_default from '../../assets/alloys3d/fox-black-red.glb?url'
import fox_black_red_thumb_default from '../../assets/alloys3d/fox-black-red-thumb.png'
import fox_black_silver_close_default from '../../assets/alloys3d/fox-black-silver-close.glb?url'
import fox_black_silver_close_thumb_default from '../../assets/alloys3d/fox-black-silver-close-thumb.png'
import fox_black_silver_five_default from '../../assets/alloys3d/fox-black-silver-five.glb?url'
import fox_black_silver_five_thumb_default from '../../assets/alloys3d/fox-black-silver-five-thumb.png'
import fox_black_silver_multi_default from '../../assets/alloys3d/fox-black-silver-multi.glb?url'
import fox_black_silver_multi_thumb_default from '../../assets/alloys3d/fox-black-silver-multi-thumb.png'
import fox_black_multi_default from '../../assets/alloys3d/fox-black-multi.glb?url'
import fox_black_multi_thumb_default from '../../assets/alloys3d/fox-black-multi-thumb.png'
import fox_heavy_duty_black_default from '../../assets/alloys3d/fox-heavy-duty-black.glb?url'
import fox_heavy_duty_black_thumb_default from '../../assets/alloys3d/fox-heavy-duty-black-thumb.png'
import fox_midnight_spoke_default from '../../assets/alloys3d/fox-midnight-spoke.glb?url'
import fox_midnight_spoke_thumb_default from '../../assets/alloys3d/fox-midnight-spoke-thumb.png'
import fox_motorsport_default from '../../assets/alloys3d/fox-motorsport.glb?url'
import fox_motorsport_thumb_default from '../../assets/alloys3d/fox-motorsport-thumb.png'
import fox_silver_spoke_default from '../../assets/alloys3d/fox-silver-spoke.glb?url'
import fox_silver_spoke_thumb_default from '../../assets/alloys3d/fox-silver-spoke-thumb.png'
import fox_brand_default from '../../assets/logos/alloy-brands/fox-racing.png'

// node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js
var _tempNormal = new Vector3();
function getUv(faceDirVector, normal, uvAxis, projectionAxis, radius, sideLength) {
	const totArcLength = 2 * Math.PI * radius / 4;
	const centerLength = Math.max(sideLength - 2 * radius, 0);
	const halfArc = Math.PI / 4;
	_tempNormal.copy(normal);
	_tempNormal[projectionAxis] = 0;
	_tempNormal.normalize();
	const arcUvRatio = .5 * totArcLength / (totArcLength + centerLength);
	const arcAngleRatio = 1 - _tempNormal.angleTo(faceDirVector) / halfArc;
	if (Math.sign(_tempNormal[uvAxis]) === 1) return arcAngleRatio * arcUvRatio;
	else return centerLength / (totArcLength + centerLength) + arcUvRatio + arcUvRatio * (1 - arcAngleRatio);
}
/**
* A special type of box geometry with rounded corners and edges.
*
* ```js
* const geometry = new RoundedBoxGeometry();
* const material = new THREE.MeshStandardMaterial( { color: 0x00ff00 } );
* const cube = new THREE.Mesh( geometry, material );
* scene.add( cube );
* ```
*
* @augments BoxGeometry
* @three_import import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
*/
var RoundedBoxGeometry = class RoundedBoxGeometry extends BoxGeometry {
	/**
	* Constructs a new rounded box geometry.
	*
	* @param {number} [width=1] - The width. That is, the length of the edges parallel to the X axis.
	* @param {number} [height=1] - The height. That is, the length of the edges parallel to the Y axis.
	* @param {number} [depth=1] - The depth. That is, the length of the edges parallel to the Z axis.
	* @param {number} [segments=2] - Number of segments that form the rounded corners.
	* @param {number} [radius=0.1] - The radius of the rounded corners.
	*/
	constructor(width = 1, height = 1, depth = 1, segments = 2, radius = .1) {
		const totalSegments = segments * 2 + 1;
		radius = Math.min(width / 2, height / 2, depth / 2, radius);
		super(1, 1, 1, totalSegments, totalSegments, totalSegments);
		this.type = "RoundedBoxGeometry";
		/**
		* Holds the constructor parameters that have been
		* used to generate the geometry. Any modification
		* after instantiation does not change the geometry.
		*
		* @type {Object}
		*/
		this.parameters = {
			width,
			height,
			depth,
			segments,
			radius
		};
		if (totalSegments === 1) return;
		const geometry2 = this.toNonIndexed();
		this.index = null;
		this.attributes.position = geometry2.attributes.position;
		this.attributes.normal = geometry2.attributes.normal;
		this.attributes.uv = geometry2.attributes.uv;
		const position = new Vector3();
		const normal = new Vector3();
		const box = new Vector3(width, height, depth).divideScalar(2).subScalar(radius);
		const positions = this.attributes.position.array;
		const normals = this.attributes.normal.array;
		const uvs = this.attributes.uv.array;
		const faceTris = positions.length / 6;
		const faceDirVector = new Vector3();
		const halfSegmentSize = .5 / totalSegments;
		for (let i = 0, j = 0; i < positions.length; i += 3, j += 2) {
			position.fromArray(positions, i);
			normal.copy(position);
			normal.x -= Math.sign(normal.x) * halfSegmentSize;
			normal.y -= Math.sign(normal.y) * halfSegmentSize;
			normal.z -= Math.sign(normal.z) * halfSegmentSize;
			normal.normalize();
			positions[i + 0] = box.x * Math.sign(position.x) + normal.x * radius;
			positions[i + 1] = box.y * Math.sign(position.y) + normal.y * radius;
			positions[i + 2] = box.z * Math.sign(position.z) + normal.z * radius;
			normals[i + 0] = normal.x;
			normals[i + 1] = normal.y;
			normals[i + 2] = normal.z;
			switch (Math.floor(i / faceTris)) {
				case 0:
					faceDirVector.set(1, 0, 0);
					uvs[j + 0] = getUv(faceDirVector, normal, "z", "y", radius, depth);
					uvs[j + 1] = 1 - getUv(faceDirVector, normal, "y", "z", radius, height);
					break;
				case 1:
					faceDirVector.set(-1, 0, 0);
					uvs[j + 0] = 1 - getUv(faceDirVector, normal, "z", "y", radius, depth);
					uvs[j + 1] = 1 - getUv(faceDirVector, normal, "y", "z", radius, height);
					break;
				case 2:
					faceDirVector.set(0, 1, 0);
					uvs[j + 0] = 1 - getUv(faceDirVector, normal, "x", "z", radius, width);
					uvs[j + 1] = getUv(faceDirVector, normal, "z", "x", radius, depth);
					break;
				case 3:
					faceDirVector.set(0, -1, 0);
					uvs[j + 0] = 1 - getUv(faceDirVector, normal, "x", "z", radius, width);
					uvs[j + 1] = 1 - getUv(faceDirVector, normal, "z", "x", radius, depth);
					break;
				case 4:
					faceDirVector.set(0, 0, 1);
					uvs[j + 0] = 1 - getUv(faceDirVector, normal, "x", "y", radius, width);
					uvs[j + 1] = 1 - getUv(faceDirVector, normal, "y", "x", radius, height);
					break;
				case 5:
					faceDirVector.set(0, 0, -1);
					uvs[j + 0] = getUv(faceDirVector, normal, "x", "y", radius, width);
					uvs[j + 1] = 1 - getUv(faceDirVector, normal, "y", "x", radius, height);
			}
		}
	}
	/**
	* Factory method for creating an instance of this class from the given
	* JSON object.
	*
	* @param {Object} data - A JSON object representing the serialized geometry.
	* @returns {RoundedBoxGeometry} A new instance.
	*/
	static fromJSON(data) {
		return new RoundedBoxGeometry(data.width, data.height, data.depth, data.segments, data.radius);
	}
};
// src/renderer/src/components/showroom/furniture.js
var PI = Math.PI;
var TAU$1 = 2 * PI;
var ink = 1119771;
var carbon = 2436662;
var slate = 4279639;
var steel = 9807023;
var silver = 0xe8eff5;
var gold = 0xffbd50;
var red = 0xe82f20;
var white = 0xf4faff;
var ember = 0xff4529;
var sides = [-1, 1];
function fixture(room, name, angle, radius, toe, build) {
	const root = new Group();
	root.name = name;
	root.position.set(radius * Math.sin(angle), -.124, radius * Math.cos(angle));
	root.rotation.y = angle - PI + toe;
	root.visible = false;
	const batches = /* @__PURE__ */ new Map();
	const standard = (roughness, metalness, options) => new MeshStandardMaterial({
		vertexColors: true,
		roughness,
		metalness,
		...options
	});
	const satin = standard(.37, .42), metal = standard(.215, .82), soft = standard(.67, .05);
	const enamel = standard(.245, .23);
	const lamp = new MeshBasicMaterial({
		vertexColors: true,
		toneMapped: false
	});
	const shadow = new MeshBasicMaterial({
		vertexColors: true,
		transparent: true,
		depthWrite: false
	});
	let frame = new Matrix4();
	function local(x, y, z, yaw, draw) {
		const prior = frame;
		frame = prior.clone().multiply(new Matrix4().makeRotationY(yaw).setPosition(x, y, z));
		draw();
		frame = prior;
	}
	function put(g, mat, tint, x, y, z, rx = 0, ry = 0, rz = 0) {
		const transform = new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz, "YXZ"));
		g.applyMatrix4(transform.setPosition(x, y, z)).applyMatrix4(frame);
		const n = g.attributes.position.count;
		if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
		g.deleteAttribute("uv");
		if (!g.attributes.color) {
			const c = new Color(tint), a = new Float32Array(3 * n);
			for (let i = 0; i < n; ++i) c.toArray(a, 3 * i);
			g.setAttribute("color", new BufferAttribute(a, 3));
		}
		if (!batches.has(mat)) batches.set(mat, []);
		batches.get(mat).push(g);
	}
	const box = (m, c, x, y, z, w, h, d, bevel = 0, rx = 0, rz = 0) => put(bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new BoxGeometry(w, h, d), m, c, x, y, z, rx, 0, rz);
	const disc = (m, c, x, y, z, r, h, rx = 0, n = 32) => put(new CylinderGeometry(r, r, h, n), m, c, x, y, z, rx);
	const turned = (m, c, x, y, z, profile, rx = 0, n = 32) => put(new LatheGeometry(profile.map((p) => new Vector2(...p)), n), m, c, x, y, z, rx);
	function shade(x, z, w, d) {
		const g = new PlaneGeometry(w, d, 8, 6), p = g.attributes.position;
		const color = new Float32Array(4 * p.count);
		for (let i = 0; i < p.count; ++i) {
			const u = 2 * p.getX(i) / w, v = 2 * p.getY(i) / d;
			color[4 * i + 3] = .62 * (1 - u ** 4) * (1 - v ** 4);
		}
		g.setAttribute("color", new BufferAttribute(color, 4));
		put(g, shadow, 0, x, .004, z, -PI / 2);
	}
	build({
		put,
		box,
		disc,
		turned,
		local,
		shade,
		standard,
		satin,
		metal,
		soft,
		enamel,
		lamp
	});
	for (const [material, parts] of batches) {
		const geometry = mergeGeometries(parts, false);
		const batch = new Mesh(geometry, material);
		batch.name = `${name} • ${root.children.length + 1}`;
		root.add(batch);
		for (const part of parts) part.dispose();
	}
	room.add(root);
	return root;
}
function buildCabinet({ put, box, disc, turned, shade, standard, satin, metal, lamp }) {
	const glass = standard(.1, .42, {
		transparent: true,
		opacity: .105,
		depthWrite: false,
		side: 2
	});
	glass.forceSinglePass = true;
	const prize = standard(.19, .74, {
		emissive: 0xffe1a4,
		emissiveIntensity: .12
	});
	const warm = 0xffe1a0;
	shade(0, 0, 3.22, 1.06);
	box(satin, ink, 0, .07, 0, 2.68, .14, .64);
	box(lamp, ember, 0, .14, 0, 2.71, .016, .66);
	box(satin, carbon, 0, .328, 0, 2.86, .36, .79, .028);
	box(metal, steel, 0, .509, 0, 2.84, .023, .78);
	for (const x of [
		-.92,
		0,
		.92
	]) {
		box(satin, ink, x, .325, .4, .905, .299, .015);
		box(metal, slate, x, .445, .412, .855, .017, .017);
	}
	box(satin, ink, 0, 1.61, -.34, 2.8, 2.18, .07);
	for (let i = -21; i <= 21; i++) box(satin, carbon, i * .061, 1.61, -.296, .023, 2.15, .022);
	box(satin, carbon, 0, 2.758, 0, 2.86, .12, .795, .024);
	for (const y of [.535, 2.68]) {
		box(lamp, warm, 0, y, .31, 2.7, .024, .042);
		box(metal, steel, 0, y, .369, 2.81, .029, .03);
	}
	for (const s of sides) {
		box(satin, carbon, 1.374 * s, 1.61, -.315, .087, 2.18, .132);
		box(lamp, warm, 1.304 * s, 1.61, -.24, .029, 2.135, .029);
		box(metal, steel, 1.38 * s, 1.61, .35, .046, 2.18, .056);
		put(new PlaneGeometry(.665, 2.15), glass, 0xbcdcf5, 1.391 * s, 1.61, .018, 0, PI / 2);
		box(metal, silver, .022 * s, 1.4, .399, .015, .19, .036);
	}
	put(new PlaneGeometry(2.74, 2.13), glass, 0xbcdcf5, 0, 1.61, .375);
	box(satin, slate, 0, 1.365, 0, 2.734, .054, .705);
	box(lamp, warm, 0, 1.34, .341, 2.71, .018, .021);
	function cup(x, base, height, k, finish) {
		const plinth = .39 * k;
		box(satin, carbon, x, base + height / 2, 0, .62 * k, height, .48 * k, .014);
		box(metal, finish, x, base + height - .019, 0, .625 * k, .015, .485 * k);
		const y = base + height;
		box(satin, ink, x, y + .062 * k, 0, plinth, .124 * k, plinth, .011);
		box(prize, finish, x, y + .06 * k, .196 * k, .257 * k, .064 * k, .009);
		disc(metal, finish, x, y + .137 * k, 0, .164 * k, .026 * k);
		turned(prize, finish, x, y, 0, [
			[.151, .15],
			[.142, .171],
			[.084, .185],
			[.049, .217],
			[.039, .32],
			[.07, .35],
			[.076, .373],
			[.064, .396],
			[.048, .4],
			[.064, .434],
			[.147, .48],
			[.203, .545],
			[.237, .63],
			[.249, .763],
			[.281, .828],
			[.284, .854],
			[.261, .854],
			[.258, .84],
			[.233, .772],
			[.219, .639],
			[.186, .56],
			[.13, .507],
			[.001, .466]
		].map(([r, h]) => [r * k, h * k]), 0, k > .75 ? 40 : 24);
		turned(metal, finish, x, y, 0, [[.268 * k, .784 * k], [.273 * k, .799 * k]]);
		for (const side of sides) {
			const curve = new CatmullRomCurve3([
				[.247, .765],
				[.381, .795],
				[.42, .745],
				[.39, .627],
				[.273, .552],
				[.175, .512]
			].map(([u, v]) => new Vector3(side * u * k, v * k, 0)));
			put(new TubeGeometry(curve, 15, .022 * k, 6, false), prize, finish, x, y, 0);
		}
	}
	cup(0, 1.392, .247, 1.055, gold);
	for (const s of sides) cup(.856 * s, 1.392, .111, .847, silver);
	for (let i = -2; i <= 2; ++i) cup(i * .524, .521, .19 - Math.abs(i) * .047, .581, i % 2 ? silver : gold);
}
function buildLounge({ box, disc, local, shade, satin, metal, soft, enamel, lamp }) {
	const hide = 2896697, insert = 5068381;
	for (const s of sides) local(s * .976, 0, -.05, -s * .298, () => {
		shade(0, 0, 1.15, 1.105);
		disc(satin, ink, 0, .028, 0, .377, .056);
		disc(metal, steel, 0, .061, 0, .366, .014);
		disc(satin, slate, 0, .128, 0, .182, .12);
		box(satin, ink, 0, .218, 0, .945, .136, .874, .065);
		box(enamel, red, 0, .269, .031, .962, .024, .842, .012);
		box(soft, hide, 0, .368, .086, .737, .203, .735, .078);
		box(soft, hide, 0, .708, -.324, .912, .893, .222, .106, -.19);
		box(soft, insert, 0, .989, -.253, .535, .204, .149, .064, -.19);
		for (let j = 0; j < 4; j++) box(soft, insert, 0, .507 + j * .108, -.127 - j * .021, .512, .112, .153, .04, -.19);
		for (const side of sides) {
			box(soft, hide, side * .323, .755, -.167, .158, .679, .207, .07, -.19, -.09 * side);
			box(enamel, red, side * .262, .745, -.079, .018, .588, .023, .008, -.19, -.09 * side);
			box(soft, hide, side * .439, .46, .028, .162, .392, .828, .057, -.08);
			box(soft, insert, side * .439, .64, .046, .174, .082, .74, .04, -.08);
			box(metal, steel, side * .438, .395, .448, .108, .018, .013);
		}
	});
	local(0, 0, .612, 0, () => {
		shade(0, 0, 1.06, .88);
		box(satin, ink, 0, .031, 0, .684, .062, .458, .023);
		for (const s of sides) box(metal, steel, s * .219, .195, 0, .048, .331, .377, .013, 0, -.26 * s);
		box(lamp, ember, 0, .35, 0, .798, .012, .479, .006);
		box(satin, carbon, 0, .388, 0, .896, .069, .539, .029);
		box(metal, slate, 0, .427, 0, .884, .014, .524, .007);
		for (let j = 0; j < 2; ++j) local(.107 - j * .042, .434 + j * .02, 0, .11 - j * .39, () => {
			box(soft, silver, 0, .009, 0, .224, .018, .284);
			box(satin, j ? ink : red, 0, .019, 0, .23, .002, .29);
			box(enamel, red, -.069, .021, 0, .029, .002, .289);
		});
	});
}
function buildBench({ box, disc, shade, satin, metal, soft, enamel, lamp }) {
	shade(0, 0, 3.29, 1.09);
	for (const s of sides) {
		const x = .705 * s;
		for (const u of sides) for (const v of sides) {
			const a = x + .521 * u, z = .246 * v;
			disc(soft, ink, a, .085, z, .085, .092, PI / 2, 20);
			disc(metal, steel, a, .085, z, .049, .101, PI / 2, 16);
			box(satin, slate, a, .151, z, .069, .128, .112);
		}
		box(enamel, red, x, .619, 0, 1.361, .838, .733, .034);
		box(satin, ink, x, .625, .364, 1.26, .767, .037);
		let top = .989;
		for (const h of [
			.112,
			.112,
			.112,
			.174,
			.244
		]) {
			box(enamel, red, x, top - .5 * h, .396, 1.226, h - .013, .048, .011);
			box(satin, ink, x, top - .027, .424, 1.175, .034, .013);
			box(metal, silver, x, top - .018, .435, 1.178, .014, .02);
			top -= h;
		}
		for (const u of sides) box(satin, ink, x + u * .653, .622, .368, .025, .768, .018);
		box(satin, carbon, s * 1.321, 1.674, -.288, .078, 1.23, .121);
		box(metal, steel, s * 1.404, .912, 0, .055, .048, .51, .021);
		for (const v of sides) box(satin, ink, s * 1.386, .912, v * .238, .096, .09, .055);
	}
	box(satin, ink, 0, 1.046, 0, 2.821, .054, .882, .018);
	box(metal, steel, 0, 1.104, 0, 2.823, .069, .889, .017);
	box(satin, carbon, 0, 1.688, -.325, 2.637, 1.109, .059);
	for (let i = 0; i < 12; ++i) box(satin, ink, 0, 1.213 + i * .087, -.286, 2.569, .026, .024);
	box(satin, ink, 0, 2.242, -.117, 2.786, .214, .533, .025);
	box(enamel, red, 0, 2.23, .141, 2.748, .167, .047, .015);
	box(lamp, white, 0, 2.125, .108, 2.614, .024, .061);
	for (let i = 0; i < 8; ++i) {
		const x = -1.115 + .155 * i, h = .468 - .029 * i, r = .056 - .003 * i;
		box(metal, steel, x, 1.931 - h / 2, -.23, r * .677, h, .03, .01);
		disc(metal, silver, x, 1.951, -.231, r, .038, PI / 2, 16);
		disc(satin, ink, x, 1.951, -.249, r * .579, .092, PI / 2, 12);
		for (const s of sides) box(metal, silver, x + r * .581 * s, 1.93 - h, -.23, .034, .097, .036, .009, 0, .411 * s);
	}
	for (let i = 0; i < 6; i++) {
		const x = .274 + i * .149;
		disc(metal, silver, x, 1.747, -.215, .012, .424, 0, 10);
		disc(enamel, i % 2 ? red : 0xffae35, x, 1.59, -.215, .043, .189, 0, 12);
		disc(soft, ink, x, 1.659, -.215, .045, .039, 0, 12);
	}
	box(satin, slate, .65, 1.713, -.219, 1.044, .046, .137);
	box(satin, ink, -.611, 1.162, .145, 1.151, .048, .224, .015);
	for (let i = 0; i < 10; ++i) disc(metal, silver, -1.114 + .111 * i, 1.222, .145, .047 - i * .002, .127 - i * .005, 0, 12);
	box(enamel, red, .802, 1.252, .052, .733, .226, .413, .038);
	box(satin, ink, .802, 1.285, .052, .741, .025, .42, .012);
	for (const s of sides) box(metal, steel, .802 + s * .238, 1.285, .272, .058, .083, .031, .01);
}
function buildRacks({ put, box, disc, turned, shade, satin, metal, soft, enamel, lamp }) {
	shade(0, 0, 3.21, 1.072);
	for (const s of sides) {
		box(satin, ink, 1.355 * s, .053, 0, .174, .106, .819, .024);
		box(satin, carbon, 1.355 * s, 1.163, -.234, .122, 2.142, .178, .021);
		box(lamp, ember, 1.355 * s, 1.142, -.136, .023, 1.951, .021);
	}
	box(satin, carbon, 0, 2.196, -.068, 2.845, .124, .57, .017);
	box(lamp, white, 0, 2.129, .171, 2.632, .014, .037);
	for (let row = 0; row < 2; row++) {
		const base = .213 + row * .987;
		box(satin, carbon, 0, base - .052, .014, 2.785, .104, .668, .011);
		box(metal, steel, 0, base - .024, .351, 2.766, .012, .019);
		box(satin, ink, 0, base + .389, -.241, 2.663, .134, .079);
		for (const i of [
			-1,
			0,
			1
		]) {
			const x = .844 * i;
			box(metal, slate, x, base - .06, .355, .257, .042, .011);
			const coat = [
				silver,
				0xe3b16c,
				steel,
				0xabb9c6,
				silver,
				0xc58d53
			][i + 1 + 3 * row];
			const spokes = [
				5,
				7,
				6,
				8,
				5,
				10
			][i + 1 + 3 * row];
			turned(soft, 1316634, x, base + .393, 0, [
				[.268, -.139],
				[.325, -.159],
				[.36, -.151],
				[.388, -.123],
				[.393, -.097],
				[.393, -.055],
				[.383, -.052],
				[.383, -.044],
				[.393, -.041],
				[.393, .041],
				[.383, .044],
				[.383, .052],
				[.393, .055],
				[.393, .097],
				[.388, .123],
				[.36, .151],
				[.325, .159],
				[.268, .139],
				[.268, -.139]
			], PI / 2, 44);
			const y = base + .393;
			for (const s of sides) put(new RingGeometry(.332, .342, 23, 1, s * PI / 2 - .735, 1.47), enamel, row ? 0xffbf39 : silver, x, y, .161);
			disc(satin, ink, x, y, -.012, .277, .237, PI / 2, 40);
			turned(metal, coat, x, y, 0, [
				[.283, .077],
				[.283, .145],
				[.273, .163],
				[.257, .163],
				[.248, .139],
				[.248, .075]
			], PI / 2, 44);
			disc(satin, slate, x, y, .11, .193, .018, PI / 2);
			box(enamel, red, x + .166, y, .126, .068, .18, .026, .013);
			const split = (i + row) % 2 === 0;
			for (let j = 0; j < spokes; ++j) {
				const a = TAU$1 * j / spokes;
				for (const side of split ? sides : [0]) {
					const shift = side * .024;
					box(metal, coat, x - .151 * Math.sin(a) + shift * Math.cos(a), y + .151 * Math.cos(a) + shift * Math.sin(a), .147, split ? .022 : .044, .226, .028, 0, 0, a - side * .248);
				}
			}
			disc(metal, coat, x, y, .152, .085, .042, PI / 2, 24);
			disc(satin, ink, x, y, .178, .047, .021, PI / 2, 12);
			disc(enamel, row ? red : 0xffb237, x, y, .197, .031, .018, PI / 2, 6);
			for (let j = 0; j < 5; j++) disc(metal, silver, x + .063 * Math.sin(j * TAU$1 / 5), y + .063 * Math.cos(j * TAU$1 / 5), .18, .01, .018, PI / 2, 6);
		}
	}
}
function makeFurniture(room) {
	return {
		cabinet: fixture(room, "Championship vitrine", PI - .396, 7.7, .24, buildCabinet),
		lounge: fixture(room, "Drivers’ lounge", 16.5 * TAU$1 / 28, 7.76, 0, buildLounge),
		bench: fixture(room, "Pit workstation", 5.58, 7.7, -.22, buildBench),
		racks: fixture(room, "Wheel library", 1.53, 7.73, .22, buildRacks)
	};
}
// src/renderer/src/components/showroom/pavilion.js
var TAU = Math.PI * 2;
function disposeTree(root) {
	const mats = /* @__PURE__ */ new Set(), tex = /* @__PURE__ */ new Set(), geo = /* @__PURE__ */ new Set();
	root.traverse((m) => {
		if (m.geometry) geo.add(m.geometry);
		if (m.material) for (const v of [].concat(m.material)) mats.add(v);
	});
	for (const m of mats) {
		for (const v of Object.values(m)) if (v?.isTexture) tex.add(v);
		m.dispose();
	}
	for (const g of geo) g.dispose();
	for (const t of tex) t.dispose();
}
function drawn(w, h, paint) {
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	paint(canvas.getContext("2d"), w, h);
	const t = new CanvasTexture(canvas);
	t.colorSpace = SRGBColorSpace;
	t.anisotropy = 4;
	return t;
}
function typography() {
	return drawn(2048, 512, (c, w, h) => {
		c.save();
		c.translate(1070, 254);
		c.transform(1, 0, -.22, 1, 0, 0);
		c.fillStyle = "#f7f9fc";
		c.font = "1000 352px Arial, sans-serif";
		c.textAlign = "center";
		c.textBaseline = "middle";
		c.scale(1.22, 1);
		c.letterSpacing = "18px";
		c.fillText("APEX", 0, -30);
		c.restore();
		const g = c.createLinearGradient(122, 0, 320, 0);
		g.addColorStop(0, "#ff2d55");
		g.addColorStop(1, "#ff7622");
		c.fillStyle = g;
		for (let i = 0; i < 3; i++) {
			let x = 154 + i * 52;
			c.beginPath();
			c.moveTo(x, 344);
			c.lineTo(x + 35, 344);
			c.lineTo(x + 110, 102);
			c.lineTo(x + 75, 102);
			c.closePath();
			c.fill();
		}
		c.fillStyle = "#e8edf0";
		c.textBaseline = "middle";
		c.textAlign = "center";
		c.font = "bold 44px Arial,sans-serif";
		c.letterSpacing = "29px";
		c.fillText("CAREER SIM", 1024, 435);
	});
}
function shadowTexture() {
	return drawn(512, 512, (c) => {
		const g = c.createRadialGradient(256, 256, 5, 256, 256, 255);
		g.addColorStop(0, "#000");
		g.addColorStop(.53, "#000e");
		g.addColorStop(.8, "#0005");
		g.addColorStop(1, "#0000");
		c.fillStyle = g;
		c.fillRect(0, 0, 512, 512);
	});
}
function contactShade(car) {
	const sz = new Box3().setFromObject(car).getSize(new Vector3()), group = new Group(), tex = shadowTexture();
	group.name = "Ground contact";
	function add(x, z, w, l, a) {
		const shadow = new Mesh(new PlaneGeometry(w, l), new MeshBasicMaterial({
			transparent: true,
			depthWrite: false,
			opacity: a,
			map: tex,
			polygonOffset: true,
			polygonOffsetFactor: -1
		}));
		shadow.rotation.x = -Math.PI / 2;
		shadow.position.set(x, .003, z);
		group.add(shadow);
	}
	add(0, 0, sz.x * 1.55, sz.z * 1.35, .8);
	add(0, 0, sz.x * 1.03, sz.z * 1.1, .48);
	car.traverse((o) => {
		if (/^WHEEL_(LF|RF|LR|RR)$/i.test(o.name)) {
			const v = o.getWorldPosition(new Vector3());
			add(v.x, v.z, .52, .56, .93);
		}
	});
	return group;
}
function pavilion(scene, renderer, changed) {
	const room = new Group();
	room.name = "APEX • Trackside gallery";
	room.rotation.y = .64;
	scene.add(room);
	const loads = [];
	let alive = true;
	const loader = new TextureLoader();
	function map(url, color = false) {
		let done;
		loads.push(new Promise((r) => done = r));
		const t = loader.load(url, () => {
			done(true);
			if (alive) changed();
		}, void 0, () => {
			done(false);
			if (alive) changed();
		});
		if (color) t.colorSpace = SRGBColorSpace;
		t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
		t.wrapS = t.wrapT = RepeatWrapping;
		return t;
	}
	const color = map(basalt_default, true), normal = map(basalt_normal_default), roughness = map(basalt_rough_default), track = map(circuit_default, true);
	track.wrapS = MirroredRepeatWrapping;
	track.wrapT = ClampToEdgeWrapping;
	track.repeat.set(3, 1);
	track.offset.x = .11;
	const pbr = (color, roughness = .42, metalness = .18, other = {}) => new MeshStandardMaterial({
		color,
		roughness,
		metalness,
		...other
	});
	const flat = (color, opts = {}) => new MeshBasicMaterial({
		color,
		toneMapped: false,
		...opts
	});
	const carbon = pbr(2107698, .39, .57), iron = pbr(5595499, .33, .7), alloy = pbr(0xadb8c2, .31, .83), dark = pbr(1383458, .53, .25), chrome = pbr(0xc6cdd2, .18, .8), black = pbr(921877, .74, .15), light = flat(0xf6faff), ember = flat(0xff482f), accent = pbr(0xdf3421, .29, .3), glass = pbr(0x9fbfd1, .12, .52, {
		transparent: true,
		opacity: .078,
		depthWrite: false,
		side: 2
	}), smoke = flat(1389639, {
		transparent: true,
		opacity: .15,
		depthWrite: false,
		side: 2
	});
	const basalt = pbr(8752274, .85, .06, {
		map: color,
		roughnessMap: roughness,
		normalMap: normal,
		normalScale: new Vector2(.25, .25)
	});
	const diskMat = pbr(6910588, .64, .24, {
		map: color,
		roughnessMap: roughness,
		normalMap: normal,
		normalScale: new Vector2(.14, .14)
	});
	const batches = /* @__PURE__ */ new Map();
	function part(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
		const m = new Mesh(geo, mat);
		m.position.set(x, y, z);
		m.rotation.set(rx, ry, rz, "YXZ");
		m.updateMatrix();
		geo.applyMatrix4(m.matrix);
		if (!batches.has(mat)) batches.set(mat, []);
		batches.get(mat).push(geo);
	}
	const box = (x, y, z, w, h, d, m, a = 0) => part(new BoxGeometry(w, h, d), m, x, y, z, 0, a);
	const round = (r, y, h, m) => part(new CylinderGeometry(r, r, h, 192, 1, false), m, 0, y, 0);
	const ring = (r, w, y, m, start = 0, len = TAU) => part(new RingGeometry(r - w, r, Math.max(10, Math.ceil(192 * len / TAU)), 1, start, len), m, 0, y, 0, -Math.PI / 2);
	function arcbar(a, r, y, w, h, d, m) {
		box(Math.sin(a) * r, y, Math.cos(a) * r, w, h, d, m, a);
	}
	const horizon = flat(0xf4f8ff, {
		map: track,
		side: 1
	});
	part(new CylinderGeometry(38, 38, 26.53, 192, 1, true), horizon, 0, -1.96, 0);
	scene.background = new Color(9156833);
	const wrapFloor = new CircleGeometry(13, 192);
	let uv = wrapFloor.attributes.uv;
	for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 5);
	part(wrapFloor, basalt, 0, -.124, 0, -Math.PI / 2);
	round(3.86, -.083, .086, black);
	round(3.77, -.043, .06, iron);
	round(3.72, -.017, .03, dark);
	part(new CircleGeometry(3.63, 192), diskMat, 0, 0, 0, -Math.PI / 2);
	ring(3.664, .035, 6e-4, alloy);
	ring(3.707, .036, -.001, carbon);
	ring(3.74, .016, -.012, chrome);
	ring(3.77, .018, -.012, light);
	ring(3.872, .008, -.122, alloy);
	ring(4.34, .012, -.122, carbon);
	ring(7.8, .014, -.122, carbon);
	for (let i = 0; i < 4; i++) {
		const a = i * Math.PI / 2;
		ring(3.706, .026, 4e-4, ember, a + .21, .34);
		ring(3.706, .026, 4e-4, light, a + .6, .048);
		ring(3.706, .026, 4e-4, light, a + .67, .016);
	}
	for (let i = 0; i < 120; i++) arcbar(i * TAU / 120, 3.687, 6e-4, .008, .002, i % 10 === 0 ? .04 : .014, alloy);
	for (let i = 0; i < 24; i++) arcbar(i * TAU / 24, 6.85, -.122, .009, .002, 5.91, dark);
	const count = 28, S = TAU / count, R = 9.35, span = 2 * R * Math.tan(S / 2), word = flat(0xffffff, {
		map: typography(),
		transparent: true,
		alphaTest: .04,
		depthWrite: false
	});
	for (let i = 0; i < count; i++) {
		const a = i * S, aa = a + S / 2;
		const fixed = i >= 15 && i <= 18 || i >= 1 && i <= 3;
		const strips = i === 14 || i === 19 || i === 0 || i === 4;
		arcbar(a, R, 2.16, span + .018, 4.58, .024, fixed || strips ? carbon : glass);
		arcbar(a, 9.27, .02, span + .009, .265, .142, iron);
		arcbar(a, 9.254, .157, span + .01, .027, .17, alloy);
		arcbar(a, 9.23, 4.275, span + .03, .34, .22, steelMat());
		arcbar(a, 9.18, 4.08, span + .002, .027, .028, light);
		arcbar(aa, R / Math.cos(S / 2) - .063, 2.1, i % 4 === 0 ? .147 : .059, 4.44, .16, steelMat());
		arcbar(aa, R / Math.cos(S / 2) - .17, 2.1, .021, 4.42, .029, alloy);
		if (fixed) {
			arcbar(a, 9.261, 2.1, span - .033, 4.33, .105, dark);
			arcbar(a, 9.2, .25, span - .009, .021, .04, ember);
		}
		if (strips) {
			for (let q = 0; q < 16; q++) arcbar(a + S * (q / 16 - .47), 9.16, 2.1, .058, 4.35, .21, q % 3 === 0 ? iron : dark);
			arcbar(a - S * .485, 9.03, 2.12, .04, 4.25, .05, light);
		}
		if (!fixed && !strips) {
			arcbar(a, 9.215, .908, span, .027, .018, smoke);
			arcbar(a, 9.215, .964, span, .011, .018, smoke);
		}
		arcbar(aa, 7.27, 4.36, .075, .222, 4.11, carbon);
		arcbar(aa, 7.27, 4.24, .13, .026, 4.11, iron);
		arcbar(aa, 7.27, 4.464, .124, .033, 4.11, iron);
		if (i % 2 === 0) arcbar(aa, 7.26, 4.21, .033, .019, 3.48, light);
	}
	function steelMat() {
		return carbon;
	}
	for (const a of [16.5 * S, 2 * S]) {
		const r = 8.93;
		box(r * Math.sin(a), 2.34, r * Math.cos(a), 5.85, 1.83, .137, dark, a);
		part(new PlaneGeometry(5.48, 1.37), word, Math.sin(a) * 8.85, 2.33, Math.cos(a) * 8.85, 0, a + Math.PI);
		arcbar(a, 8.879999999999999, 1.415, 5.88, .022, .083, iron);
		arcbar(a, 8.869, 3.269, 5.87, .018, .083, alloy);
	}
	round(10, 4.568, .15, black);
	round(5.37, 4.298, .21, carbon);
	round(5.32, 4.174, .086, iron);
	round(5.255, 4.111, .041, light);
	round(5.215, 4.072, .053, black);
	for (let i = -7; i <= 7; i++) {
		const len = Math.sqrt(4.91 ** 2 - (i * .628) ** 2) * 2;
		box(i * .628, 4.023, 0, .563, .041, len, carbon);
		box(i * .628, 3.997, 0, .524, .014, len - .12, light);
	}
	for (const [mat, parts] of batches) {
		const geo = mergeGeometries(parts, false);
		const m = new Mesh(geo, mat);
		m.name = "Pavilion " + mat.uuid.substring(0, 5);
		m.receiveShadow = mat === diskMat || mat === basalt;
		room.add(m);
		parts.forEach((g) => g.dispose());
	}
	const hemi = new HemisphereLight(0xf2f8ff, 0xabb7c1, .69);
	scene.add(hemi);
	const sun = new DirectionalLight(0xfff5e5, 1.75);
	sun.position.set(4, 7, 4);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	Object.assign(sun.shadow.camera, {
		left: -4,
		right: 4,
		bottom: -4,
		top: 4,
		near: 1,
		far: 19
	});
	sun.shadow.camera.updateProjectionMatrix();
	sun.shadow.bias = -18e-5;
	sun.shadow.normalBias = .009;
	scene.add(sun);
	const edge = new DirectionalLight(0xc1e3ff, 1.3);
	edge.position.set(-4, 2, -4);
	scene.add(edge);
	const pm = new PMREMGenerator(renderer);
	let env = null;
	const ready = Promise.all(loads).then((ok) => {
		if (!alive) return false;
		const probe = new Scene();
		probe.background = scene.background;
		const shell = room.clone();
		probe.add(shell);
		probe.add(hemi.clone(), sun.clone());
		const boxLight = new MeshBasicMaterial({ color: new Color(4.6, 4.8, 5.1) });
		const windowLight = new MeshBasicMaterial({
			color: new Color(1.5, 1.65, 1.85),
			side: 1
		});
		shell.traverse((o) => {
			if (o.material === light) o.material = boxLight;
			if (o.material === horizon) o.material = windowLight;
		});
		env = pm.fromScene(probe, .008, .1, 65, {
			size: 256,
			position: new Vector3(0, 1, 0)
		});
		scene.environment = env.texture;
		boxLight.dispose();
		windowLight.dispose();
		pm.dispose();
		changed();
		return ok.every(Boolean);
	});
	const furniture = makeFurniture(room);
	const tiles = drawn(1024, 1024, (c, w) => {
		for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
			c.fillStyle = (i + j) % 2 ? "#35383c" : "#e7e8e8";
			c.fillRect(i * w / 12, j * w / 12, w / 12 + 1, w / 12 + 1);
			c.strokeStyle = "#888a8c";
			c.lineWidth = 1.6;
			c.strokeRect(i * w / 12, j * w / 12, w / 12, w / 12);
		}
	});
	const white = new Color(0xffffff), wall = new Color(), shine = new Color(), edgeTint = new Color();
	function apply(look) {
		const t = lookup(look.theme), l = lookup(look.light), f = lookup(look.floor);
		wall.set(look.theme === "bespoke" ? look.wall : t.color);
		const trim = look.theme === "bespoke" ? look.trim : t.accent;
		carbon.color.copy(wall);
		dark.color.copy(wall).multiplyScalar(.54);
		iron.color.copy(wall).lerp(white, .082);
		ember.color.set(trim);
		accent.color.set(trim);
		const custom = look.light === "rgb", power = custom ? look.intensity / 100 : 1;
		shine.set(custom ? look.beam : l.color);
		edgeTint.set(custom ? look.rim : l.color);
		light.color.copy(shine).multiplyScalar(power);
		sun.color.copy(shine).lerp(white, custom ? .24 : .38);
		sun.intensity = 1.75 * power;
		edge.color.copy(edgeTint).lerp(white, .12);
		edge.intensity = (look.light === "day" ? 1.3 : 2.7) * power;
		hemi.color.copy(shine).lerp(white, .53);
		hemi.intensity = .69 * Math.sqrt(power);
		scene.environmentIntensity = .76 * (.48 + .52 * power);
		const floor = look.floor === "resin" ? look.resin : f.color, grid = look.floor === "grid";
		for (const m of [diskMat, basalt]) {
			const map = grid ? tiles : color;
			if (m.map !== map) {
				m.map = map;
				m.needsUpdate = true;
			}
			m.color.set(grid ? "#ffffff" : floor);
			if (!grid && m === basalt) m.color.multiplyScalar(1.47);
			m.roughness = look.floor === "resin" ? .92 - .79 * look.finish / 100 : look.floor === "slate" ? .39 : grid ? .43 : m === basalt ? .85 : .64;
			m.metalness = look.floor === "copper" ? .74 : look.floor === "resin" ? .36 : m === basalt ? .06 : .24;
		}
		for (const [key, group] of Object.entries(furniture)) group.visible = look.furniture.includes(key);
		renderer.shadowMap.needsUpdate = true;
		changed();
	}
	return {
		ready,
		apply,
		dispose() {
			alive = false;
			tiles.dispose();
			color.dispose();
			sun.shadow.dispose();
			env?.dispose();
			if (!env) pm.dispose();
			scene.environment = null;
			disposeTree(room);
			room.removeFromParent();
		}
	};
}
// src/renderer/src/components/showroom/dds.js
function requireDDS(ok, reason) {
	if (!ok) throw new Error("DDS: " + reason);
}
function rgb565(palette, i, color) {
	const r = color >> 11, g = color >> 5 & 63, b = color & 31;
	palette[i] = r << 3 | r >> 2;
	palette[i + 1] = g << 2 | g >> 4;
	palette[i + 2] = b << 3 | b >> 2;
}
function decodeBlocks(src, start, w, h, codec, out) {
	const colors = /* @__PURE__ */ new Uint8Array(12), alpha = /* @__PURE__ */ new Uint8Array(8);
	const stride = codec === 1 ? 8 : 16;
	let block = start;
	for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4, block += stride) {
		const c = block + stride - 8;
		const a = src[c] | src[c + 1] << 8, b = src[c + 2] | src[c + 3] << 8;
		rgb565(colors, 0, a);
		rgb565(colors, 3, b);
		const half = codec === 1 && a <= b;
		for (let i = 0; i < 3; i++) {
			const p = colors[i], q = colors[3 + i];
			colors[6 + i] = half ? (p + q) / 2 : (2 * p + q) / 3;
			colors[9 + i] = half ? 0 : (p + 2 * q) / 3;
		}
		if (codec === 5) {
			alpha[0] = src[block];
			alpha[1] = src[block + 1];
			const n = alpha[0] > alpha[1] ? 7 : 5;
			alpha[6] = 0;
			alpha[7] = 255;
			for (let i = 1; i < n; i++) alpha[i + 1] = ((n - i) * alpha[0] + i * alpha[1]) / n;
		}
		for (let row = 0; row < 4 && row + y < h; row++) {
			const indices = src[c + 4 + row];
			let dst = 4 * ((y + row) * w + x);
			for (let col = 0; col < 4 && col + x < w; col++) {
				const i = (indices >> 2 * col & 3) * 3;
				const pixel = row * 4 + col;
				out[dst++] = colors[i];
				out[dst++] = colors[i + 1];
				out[dst++] = colors[i + 2];
				if (codec === 5) {
					const bit = pixel * 3, pos = block + 2 + (bit >> 3);
					out[dst++] = alpha[(src[pos] | src[pos + 1] << 8) >> (bit & 7) & 7];
				} else if (codec === 3) out[dst++] = 17 * (src[block + (pixel >> 1)] >> (pixel & 1) * 4 & 15);
				else out[dst++] = half && i === 9 ? 0 : 255;
			}
		}
	}
}
function decodeDDS(bytes, maxSize = 2048, pixelBudget = 16777216) {
	const hdr = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const u = (offset) => hdr.getUint32(offset, true);
	requireDDS(bytes.length >= 128 && u(0) === 542327876 && u(4) === 124 && u(76) === 32, "invalid header");
	let h = u(12), w = u(16), start = 128;
	requireDDS(w > 0 && h > 0 && w <= 16384 && h <= 16384 && !(u(112) & 2097664), "not a 2D texture");
	let mips = Math.max(1, u(28));
	requireDDS(mips <= 1 + Math.floor(Math.log2(Math.max(w, h))), "invalid mip count");
	let codec = 0, bpp = u(88) / 8;
	let channels = [
		u(92),
		u(96),
		u(100),
		u(104)
	].map((mask) => [
		255,
		65280,
		0xff0000,
		0xff000000
	].indexOf(mask));
	if (u(80) & 4) {
		const fourCC = String.fromCharCode(...bytes.subarray(84, 88));
		if (fourCC === "DX10") {
			requireDDS(bytes.length >= 148 && u(132) === 3 && u(140) === 1 && !(u(136) & 4), "unsupported texture array");
			start += 20;
			const format = u(128);
			codec = {
				71: 1,
				72: 1,
				74: 3,
				75: 3,
				77: 5,
				78: 5
			}[format] || 0;
			if (!codec) {
				requireDDS([
					28,
					29,
					87,
					91
				].includes(format), "unsupported DXGI format " + format);
				bpp = 4;
				channels = format < 30 ? [
					0,
					1,
					2,
					3
				] : [
					2,
					1,
					0,
					3
				];
			}
		} else {
			requireDDS(/^DXT[135]$/.test(fourCC), "unsupported compression");
			codec = Number(fourCC[3]);
		}
	} else {
		if (u(80) & 131072) channels[1] = channels[2] = channels[0];
		requireDDS([
			1,
			2,
			3,
			4
		].includes(bpp) && channels.slice(0, 3).every((i) => i >= 0 && i < bpp) && channels[3] < bpp, "unsupported channel masks");
	}
	let rowPitch;
	for (;;) {
		rowPitch = codec ? Math.ceil(w / 4) * (codec === 1 ? 8 : 16) : w * bpp;
		if (!codec && u(8) & 8 && start <= 148) rowPitch = Math.max(rowPitch, u(20));
		const size = rowPitch * (codec ? Math.ceil(h / 4) : h);
		requireDDS(start + size <= bytes.length, "truncated pixels");
		if (Math.max(w, h) <= maxSize || --mips === 0) break;
		start += size;
		w = Math.max(w >> 1, 1);
		h = Math.max(h >> 1, 1);
	}
	requireDDS(w * h <= Math.min(pixelBudget, 16777216), "texture budget exceeded");
	const pixels = new Uint8Array(4 * w * h);
	if (codec) decodeBlocks(bytes, start, w, h, codec, pixels);
	else {
		const [r, g, b, a] = channels;
		let dst = 0;
		for (let y = 0; y < h; y++) {
			let src = start + y * rowPitch;
			for (let x = 0; x < w; x++, src += bpp) {
				pixels[dst++] = bytes[src + r];
				pixels[dst++] = bytes[src + g];
				pixels[dst++] = bytes[src + b];
				pixels[dst++] = a < 0 ? 255 : bytes[src + a];
			}
		}
	}
	return {
		pixels,
		width: w,
		height: h
	};
}
/** Uncompressed 32-bit BGRA DDS. Assetto Corsa loads this in skin folders as Plate_D.dds. */
function encodeDDS(rgba, width, height) {
	const w = width | 0, h = height | 0;
	if (w < 1 || h < 1 || w > 4096 || h > 4096) throw new Error("DDS size out of range");
	if (!rgba || rgba.length < w * h * 4) throw new Error("DDS pixel buffer too small");
	const out = new Uint8Array(128 + w * h * 4);
	const view = new DataView(out.buffer);
	view.setUint32(0, 542327876, true);
	view.setUint32(4, 124, true);
	view.setUint32(8, 135183, true);
	view.setUint32(12, h, true);
	view.setUint32(16, w, true);
	view.setUint32(20, w * 4, true);
	view.setUint32(28, 1, true);
	view.setUint32(76, 32, true);
	view.setUint32(80, 65, true);
	view.setUint32(88, 32, true);
	view.setUint32(92, 0xff0000, true);
	view.setUint32(96, 65280, true);
	view.setUint32(100, 255, true);
	view.setUint32(104, 0xff000000, true);
	view.setUint32(108, 4096, true);
	let dst = 128;
	for (let i = 0; i < w * h; i++) {
		const src = i * 4;
		out[dst++] = rgba[src + 2];
		out[dst++] = rgba[src + 1];
		out[dst++] = rgba[src];
		out[dst++] = rgba[src + 3];
	}
	return out;
}
// src/renderer/src/components/showroom/kn5.js
var basename = (name) => name.split(/[\\/]/).pop().toLowerCase();
var decoder = new TextDecoder();
var Reader = class {
	constructor(buffer) {
		this.data = new DataView(buffer);
		this.pos = 0;
	}
	check(ok, reason) {
		if (!ok) throw new Error("Invalid, encrypted or unsupported KN5 at byte " + this.pos + ": " + reason);
	}
	take(n) {
		const offset = this.pos;
		this.check(n >= 0 && n <= this.data.byteLength - offset, "truncated record");
		this.pos += n;
		return offset;
	}
	byte() {
		return this.data.getUint8(this.take(1));
	}
	flag() {
		const b = this.byte();
		this.check(b <= 1, "invalid flag");
		return b === 1;
	}
	uint(limit = 0xffffffff) {
		const n = this.data.getUint32(this.take(4), true);
		this.check(n <= limit, "count or index out of range");
		return n;
	}
	float() {
		const f = this.data.getFloat32(this.take(4), true);
		this.check(Number.isFinite(f), "non-finite value");
		return f;
	}
	bytes(n) {
		return new Uint8Array(this.data.buffer, this.take(n), n);
	}
	string() {
		return decoder.decode(this.bytes(this.uint(4096)));
	}
};
function materialRecord(r) {
	const name = r.string(), shader = r.string(), blend = r.byte(), cutout = r.flag();
	r.check(blend <= 2, "unknown material blend mode");
	r.uint();
	const props = Object.create(null), maps = Object.create(null);
	for (let n = r.uint(512); n; n--) {
		const key = r.string();
		props[key] = r.float();
		r.take(36);
	}
	for (let n = r.uint(128); n; n--) {
		const key = r.string();
		r.uint();
		maps[key] = basename(r.string());
	}
	return {
		name,
		shader,
		blend,
		cutout,
		props,
		maps
	};
}
function readGeometry(r, skinned, counts) {
	if (skinned) for (let n = r.uint(1024); n; n--) {
		r.string();
		r.take(64);
	}
	const count = r.uint(65536);
	counts.vertices += count;
	r.check(counts.vertices <= 5e6, "too many vertices");
	const stride = skinned ? 76 : 44;
	const start = r.take(count * stride);
	const pos = new Float32Array(3 * count), normals = new Float32Array(3 * count), uv = new Float32Array(2 * count);
	let normalCount = 0;
	for (let i = 0, v = start; i < count; i++, v += stride) {
		for (let k = 0; k < 3; k++) {
			const p = r.data.getFloat32(v + k * 4, true);
			const n = r.data.getFloat32(v + 12 + k * 4, true);
			r.check(Math.abs(p) < 1e6 && Math.abs(n) < 10, "invalid vertex");
			pos[i * 3 + k] = p;
			normals[i * 3 + k] = n;
		}
		const j = i * 3;
		if (normals[j] || normals[j + 1] || normals[j + 2]) normalCount++;
		const u = r.data.getFloat32(v + 24, true), t = r.data.getFloat32(v + 28, true);
		r.check(Math.abs(u) < 1e6 && Math.abs(t) < 1e6, "invalid UV");
		uv[i * 2] = u;
		uv[i * 2 + 1] = t;
	}
	const n = r.uint(1e7);
	counts.triangles += n / 3;
	r.check(n % 3 === 0 && counts.triangles <= 1e7, "invalid triangle count");
	const first = r.take(n * 2), indices = new Uint16Array(n);
	for (let i = 0; i < n; i++) {
		const idx = r.data.getUint16(first + 2 * i, true);
		r.check(idx < count, "invalid triangle index");
		indices[i] = idx;
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new BufferAttribute(pos, 3));
	geometry.setAttribute("normal", new BufferAttribute(normals, 3));
	geometry.setAttribute("uv", new BufferAttribute(uv, 2));
	geometry.setIndex(new BufferAttribute(indices, 1));
	if (!normalCount) geometry.computeVertexNormals();
	else geometry.normalizeNormals();
	return geometry;
}
function parse(buffer, notes) {
	const r = new Reader(buffer);
	r.check(decoder.decode(r.bytes(6)) === "sc6969", "missing signature");
	const version = r.uint();
	r.check(version === 5 || version === 6, "expected version 5 or 6");
	if (version === 6) r.uint();
	const embedded = /* @__PURE__ */ new Map(), records = [], meshes = [];
	for (let n = r.uint(8192); n; n--) {
		r.uint();
		const key = basename(r.string()), bytes = r.bytes(r.uint(268435456));
		if (bytes.length) embedded.set(key, bytes);
	}
	for (let n = r.uint(4096); n; n--) records.push(materialRecord(r));
	const counts = {
		nodes: 0,
		vertices: 0,
		triangles: 0,
		meshes: 0
	};
	function node(depth, enabled) {
		r.check(++counts.nodes <= 5e4 && depth < 96, "excessive hierarchy");
		const kind = r.uint(3), name = r.string(), children = r.uint(5e4), active = r.flag();
		r.check(kind > 0, "unknown node type");
		const shown = enabled && active && !/^(?:RIM_BLUR|WHEEL_BLUR|TYRE_BLUR|COCKPIT_LR|STEER_LR)(?:_|$)|(?:rim|wheel|tyre|tire|cerchion[ei]|alloy)[_ -]?blur|blur[_ -]?(?:rim|wheel|tyre|tire)/i.test(name);
		const group = new Group();
		group.name = name;
		if (kind === 1) {
			const e = group.matrix.elements;
			for (let i = 0; i < 16; i++) e[i] = r.float();
			r.check(e.every((x) => Math.abs(x) < 1e6) && Math.abs(e[15] - 1) < .01, "invalid transform");
			group.matrixAutoUpdate = false;
			group.matrix.decompose(group.position, group.quaternion, group.scale);
		} else {
			const shadow = r.flag(), visible = r.flag(), transparent = r.flag();
			const geo = readGeometry(r, kind === 3, counts);
			const id = r.uint(records.length - 1);
			r.uint();
			let renderable = true;
			if (kind === 2) {
				r.take(24);
				renderable = r.flag();
			} else {
				r.take(8);
				notes.add("Skinned surfaces shown in their static bind pose.");
			}
			const rec = records[id];
			const blurMat = /^(?:object|polymsh|geometry|box|cylinder|mesh|shape)\d*/i.test(name) && /(?:rim|wheel|cerchion[ei]|alloy|tyre|tire).*blur|blur.*(?:rim|wheel|cerchion[ei]|alloy)/i.test((rec?.name || "") + " " + (rec?.maps?.txDiffuse || ""));
			if (shown && visible && renderable && !blurMat && geo.index.count) {
				const mesh = new Mesh(geo, null);
				mesh.name = name;
				group.add(mesh);
				meshes.push({
					mesh,
					id,
					transparent,
					shadow
				});
			}
		}
		for (let i = 0; i < children; i++) {
			const child = node(depth + 1, shown);
			if (child.children.length) group.add(child);
		}
		return group;
	}
	const root = node(0, true);
	r.check(r.pos <= buffer.byteLength && meshes.length, "unexpected end or no visible meshes ");
	counts.meshes = meshes.length;
	root.updateMatrixWorld(true);
	const box = new Box3().setFromObject(root, true);
	const size = box.getSize(new Vector3());
	r.check(!box.isEmpty() && size.toArray().every((x) => x > 0 && x <= 100) && [...box.min, ...box.max].every((x) => Math.abs(x) < 1e3), "invalid car bounds");
	return {
		root,
		box,
		records,
		meshes,
		embedded,
		counts,
		version
	};
}
function textureSource(embedded, skins, notes, overrides) {
	const cache = /* @__PURE__ */ new Map();
	let pixelsLeft = 92274688;
	async function decode(bytes, name, normal) {
		let map;
		if (bytes[0] === 68 && bytes[1] === 68 && bytes[2] === 83 && bytes[3] === 32) {
			const { pixels, width, height } = decodeDDS(bytes, !normal && /paint|skin|livery/i.test(name) ? 4096 : 1024, pixelsLeft);
			map = new DataTexture(pixels, width, height);
		} else {
			if (bytes.length < 24 || new DataView(bytes.buffer, bytes.byteOffset).getUint32(0) !== 0x89504e47) throw new Error("unsupported image");
			const png = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
			const w = png.getUint32(16), h = png.getUint32(20);
			const scale = Math.min(1, 1024 / Math.max(w, h));
			const width = Math.max(1, Math.round(w * scale)), height = Math.max(1, Math.round(h * scale));
			if (!w || !h || w > 4096 || h > 4096 || width * height > pixelsLeft) throw new Error("image budget exceeded");
			if (typeof createImageBitmap !== "function") throw new Error("PNG needs browser decoder");
			const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }), {
				premultiplyAlpha: "none",
				colorSpaceConversion: "none",
				...scale < 1 ? {
					resizeWidth: width,
					resizeHeight: height,
					resizeQuality: "high"
				} : {}
			});
			map = new Texture(bitmap);
			map.addEventListener("dispose", () => bitmap.close());
		}
		pixelsLeft -= map.image.width * map.image.height;
		map.name = name;
		map.wrapS = map.wrapT = RepeatWrapping;
		map.flipY = false;
		map.colorSpace = normal ? "" : SRGBColorSpace;
		map.anisotropy = 4;
		map.generateMipmaps = true;
		map.magFilter = LinearFilter;
		map.minFilter = LinearMipmapLinearFilter;
		map.needsUpdate = true;
		return map;
	}
	return async function texture(name, normal = false) {
		if (!name || /^null\./i.test(name)) return null;
		const key = (normal ? "n:" : "c:") + name;
		if (cache.has(key)) return cache.get(key);
		let map = null;
		const base = name.split(/[\\/]/).pop().toLowerCase();
		const stem = base.replace(/\.[^.]+$/, "");
		const hit = skins.get(name) ?? skins.get(base) ?? [...skins.entries()].find(([k]) => {
			const file = k.toLowerCase().split(/[\\/]/).pop();
			return file === base || file.replace(/\.[^.]+$/, "") === stem;
		})?.[1];
		if (hit) try {
			map = await decode(new Uint8Array(hit), name, normal);
			overrides.add(name);
		} catch (error) {
			notes.add("Skin " + name + ": " + error.message + "; trying embedded texture.");
		}
		if (!map && embedded.has(name)) try {
			map = await decode(embedded.get(name), name, normal);
		} catch (error) {
			notes.add(name + ": " + error.message);
		}
		else if (!map) notes.add("Missing texture: " + name);
		cache.set(key, map);
		return map;
	};
}
function detailTint(texture) {
	const pixels = texture?.image?.data;
	const tint = new Color(1, 1, 1);
	if (!pixels) return tint;
	let r = 0, g = 0, b = 0, n = 0;
	for (let i = 0; i < pixels.length; i += 4 * Math.max(1, Math.floor(pixels.length / 16384))) {
		r += pixels[i];
		g += pixels[i + 1];
		b += pixels[i + 2];
		n++;
	}
	return tint.setRGB(r / (255 * n), g / (255 * n), b / (255 * n), SRGBColorSpace);
}
async function makeMaterial(record, transparent, texture) {
	const { name, shader, blend, cutout, props, maps } = record;
	const paint = /body[_ ]?paint|car[_ ]?paint|^paint|^carpaint|^body$|livery/i.test(name) || /carpaint/i.test(shader);
	const glass = !/light|lamp|lens|detail_glass|headlight|taillight|head_light/i.test(name + " " + shader) && (transparent || blend === 1) && /glass|window|windscreen|windshield/i.test(name + " " + shader);
	const redLens = glass && /red/i.test(name);
	const opaque = !glass && !transparent && blend !== 1;
	const rimLogo = /logo|badge|emblem|crest|sticker|decal|cent(?:er|re)[_ -]?cap|hub[_ -]?cap|rim[_ -]?cap|wheel[_ -]?cap/i.test(name);
	const rim = !rimLogo && /rim|cerchion[ei]|alloy/i.test(name), rubber = /tyre|tire|rubber/i.test(name);
	const metallic = /chrome|mirror/i.test(name), dark = /plastic|cloth|leather|carpet|seat|carbon/i.test(name);
	let map = await texture(maps.txDiffuse);
	if (paint && !map) for (const n of [
		"Skin_00",
		"Skin00",
		"car_paint",
		"livery",
		"body",
		"paint",
		"diffuse",
		"base",
		"skin",
		"carpaint",
		"bodypaint",
		"Skin_01"
	]) {
		map = await texture(n);
		if (map) break;
	}
	const normalMap = !glass && maps.txNormal && !/flat/i.test(maps.txNormal) ? await texture(maps.txNormal, true) : null;
	const color = new Color(map ? 0xffffff : dark || rubber ? 2500395 : 0x999999);
	let metalness = .05, roughness = .52, opacity = 1;
	if (glass) {
		color.set(map ? 0xffffff : redLens ? 0xb5080d : 5400947);
		roughness = .095;
		opacity = map ? 1 : redLens ? .62 : /int_|windscreen/i.test(name + " " + shader) ? .1 : /window/i.test(name) ? .32 : .17;
	} else if (rimLogo) {
		metalness = .08;
		roughness = .36;
	} else if (paint || rim || /caliper|cage|rollbar|roll_bar|rollcage|roll_cage/i.test(name)) {
		if (props.useDetail && maps.txDetail) color.multiply(detailTint(await texture(maps.txDetail)));
		metalness = rim ? .48 : .23;
		roughness = rim ? .34 : .245;
		color.multiplyScalar(paint ? 1.17 : rim ? 1.18 : 1);
	} else if (rubber) {
		roughness = .82;
		metalness = 0;
		color.multiplyScalar(1.65);
	} else if (metallic) {
		metalness = .88;
		roughness = /mirror/i.test(name) ? .065 : .18;
		if (/mirror/i.test(name)) color.multiplyScalar(3);
	} else if (/metal|disk|disc|reflector|exhaust/i.test(name)) {
		metalness = .63;
		roughness = .32;
	} else if (/light|gloss|glass/i.test(name)) {
		metalness = .27;
		roughness = .2;
		if (/black_glass/i.test(name)) color.set(1316892);
	} else if (dark) {
		roughness = /carbon/i.test(name) ? .34 : .76;
		if (/carbon/i.test(name)) color.set(4474443);
		else if (/seat|cloth/i.test(name)) color.set(7698298);
		else if (/plastic/i.test(name) && /light/i.test(maps.txDiffuse || "")) color.set(7829884);
	}
	const options = {
		name,
		color,
		map,
		normalMap,
		metalness,
		roughness,
		opacity,
		transparent: !opaque,
		depthWrite: opaque,
		side: 0,
		alphaTest: cutout || blend === 2 ? MathUtils.clamp(props.ksAlphaRef || .42, .05, .95) : 0,
		...rimLogo && (!opaque || cutout || blend === 2) ? {
			polygonOffset: true,
			polygonOffsetFactor: -1,
			polygonOffsetUnits: -1
		} : {}
	};
	if (paint) return new MeshPhysicalMaterial({
		...options,
		clearcoat: .85,
		clearcoatRoughness: .14
	});
	return new MeshStandardMaterial(options);
}
/** Load a local, unencrypted AC car. Skin keys are lower-case file basenames.
* Returns an identity-root Group, metres, Y up and nose along +Z. */
async function loadKn5(arrayBuffer, skins = /* @__PURE__ */ new Map()) {
	if (!(arrayBuffer instanceof ArrayBuffer) || !(skins instanceof Map)) throw new TypeError("Expected KN5 ArrayBuffer and skin Map");
	const notes = /* @__PURE__ */ new Set(), overrides = /* @__PURE__ */ new Set();
	const { root, box, records, meshes, embedded, counts, version } = parse(arrayBuffer, notes);
	const texture = textureSource(embedded, skins, notes, overrides);
	const materials = /* @__PURE__ */ new Map();
	for (const { mesh, id, transparent, shadow } of meshes) {
		const key = id + ":" + transparent;
		if (!materials.has(key)) materials.set(key, await makeMaterial(records[id], transparent, texture));
		const mat = materials.get(key).clone();
		mesh.material = mat;
		mesh.userData.diffuse = records[id]?.maps?.txDiffuse || mat.map?.name || "";
		mesh.userData.shader = records[id]?.shader || "";
		mesh.material.shader = records[id]?.shader || "";
		mesh.userData.paint = {
			color: mat.color.clone(),
			map: mat.map,
			normalMap: mat.normalMap,
			opacity: mat.opacity,
			transparent: mat.transparent,
			depthWrite: mat.depthWrite
		};
		mesh.castShadow = shadow && !mesh.material.transparent;
		mesh.receiveShadow = !mesh.material.transparent;
	}
	const car = new Group(), centered = new Group();
	car.name = "KN5";
	centered.name = "Ground alignment";
	box.getCenter(centered.position).negate();
	centered.position.y = -box.min.y;
	centered.add(root);
	car.add(centered);
	car.updateMatrixWorld(true);
	car.userData.kn5 = {
		version,
		...counts,
		materials: materials.size,
		skinTextures: [...overrides],
		warnings: [...notes]
	};
	car.userData.note = ["KS shaders approximated with Three.js PBR and static detail tints.", ...notes].join(" ");
	return car;
}
// src/renderer/src/components/showroom/parts.js
function partBlob(mesh) {
	const bits = [];
	const mat = mesh?.material;
	if (mat?.name) bits.push(mat.name);
	if (mesh?.name) bits.push(mesh.name);
	return bits.join(" ").toLowerCase();
}
function materialName(mesh) {
	return String(mesh?.material?.name || "").toLowerCase();
}
function meshName(mesh) {
	return String(mesh?.name || "").toLowerCase();
}
function shaderName(mesh) {
	return String(mesh?.material?.shader || mesh?.userData?.shader || "").toLowerCase();
}
function textureName(mesh) {
	const raw = mesh?.userData?.diffuse || mesh?.material?.map?.name || "";
	return String(raw).split(/[\\/]/).pop().toLowerCase();
}
var INTERIOR = /(^|[^a-z0-9])int([^a-z0-9]|$)|interior|cockpit|cabin|headliner|carpet|seatbelt|(^|[^a-z0-9])seats?([^a-z0-9]|$)|dashboard|(^|[^a-z0-9])dash([^a-z0-9]|$)|suede|leather|doorcard|dashpad|dashstructure|interni|abitacolo|selleria|(^|[^a-z0-9])pelle([^a-z0-9]|$)/;
var BODY = /body[_ ]?paint|car[_ ]?paint|carpaint|bodypaint|body_shell|body_colou?r|body_diffuse|body_gt|car_body|wccarbody|carbody|paintjob|carrozzeria|carrosserie|vernice|ext_body(?!_frame)|(^|[^a-z0-9])livery([^a-z0-9]|$)|livrea|(^|[^a-z0-9])paint([^a-z0-9]|$)|body_a|doorlf|doorrf|doorlr|doorrr|bonnet|boot_top|boot_base|(^|[^a-z0-9])skin[_ ]?\d+|(^|[^a-z0-9])body([^a-z0-9]|$)|car_chassis|mat_carpaint|^skin$/;
var ALLOY = /(^|[^a-z0-9])(rim|rims|alloy|alloys)([^a-z0-9]|$)|wheel_disk|brake.?dis[ck]|discofreno|(^|[^a-z0-9])discs?([^a-z0-9]|$)|(^|[^a-z0-9])wheels?([^a-z0-9]|$)|cerchion[ei]|cerchi|(^|[^a-z0-9])felge|(^|[^a-z0-9])jante/;
var CALIPER = /caliper|pinza|pinze|brake.?calip|brake.?claw|brakeclaw/;
var ROLLBAR = /(?:roll[_ -]?bar|roll[_ -]?cage|rollbar|rollcage|safety[_ -]?cage|gabbia|(?:^|[^a-z0-9])cage(?:[^a-z0-9]|$))/;
var ANTI_ROLL = /anti[_ -]?roll|sway[_ -]?bar|stabiliz/;
var ROLLBAR_SKIP = /logo|badge|emblem|decal|sticker|seat|dash|alcantara|carpet|leather|electronics|foam|padding/;
var RIM_LOGO = /logo|badge|emblem|crest|sticker|decal|brand|cent(?:er|re)[_ -]?cap|hub[_ -]?cap|rim[_ -]?cap|wheel[_ -]?cap|cap[_ -]?logo/;
var TRIM = /trim|plastic|plastica|carbon|chrome|cromato|grill|grille|griglia|skirt|arch|splitter|aero|surround|frame|bumper|mirror|vinyl|black_?glass|window_black|(^|[^a-z0-9])rubber([^a-z0-9]|$)/;
var LIGHT = /light|lamp|reflector|lens|taillight|headlight|foglight|fanali|(^|[^a-z])luci([^a-z]|$)/;
var PLATE = /plate_d|plate_nm|plate_atlas|plate_base|ext_plate|num(?:ber)?[_ ]?plate|(^|[^a-z])plate([^a-z]|$)|targa|license/;
var TYRE = /(^|[^a-z])(tyre|tire|gomma)([^a-z]|$)/;
var GLASS = /(^|[^a-z])glass|window|windscreen|windshield|windsheild|rearglass|(^|[^a-z])gls_|vetro|cristal/;
var FRAME = /black_?glass|window_black|body_frame|ext_body_frame|window.?frame|windscreen.?frame|rear.?window.?surround/;
var CABIN_SKIP = /gauge|dial|needle|display|cluster|rpm|speedo|tach|tacho|knob|button|switch|clock|steer|(^|[^a-z0-9])sw_|steering|quick_release|paddle|stalk|mirror|badge|chrome|speaker|electronics|symbol|int_metal|int_chrome|volante/;
var LIGHT_GLASS = /headlight|taillight|fog|gauge|dial|light|fanali|sidemarker|detail_glass|glassltl|glassrtl|glass_headlight/;
var PAINT_SHADER = /damage_dirt/;
var PAINT_MAP = /car[_-]?paint|body[_-](paint|colou?r|diffuse|ao)|ao_body|skin[_-]?base|skin[_-]?\d+|skin_ao|chassis_colou?r|livery|livrea|paintjob|(^|[^a-z])paint([^a-z]|$)|car_chassis|(^|[^a-z])body\.(dds|png|jpe?g)$/;
var TANK = /fuel[_ ]?tank|fueltank|serbatoio/;
var TANK_SKIP = /arrow|gauge|dial|cluster|led|lcd|line|pickup|vent|(^|[^a-z])cap([^a-z]|$)/;
var CHASSIS_MAP = /chassis[_-]?(ao|colou?r)/;
var BODY_CHASSIS = /car[_-]?chassis|carpaint|ext_carpaint|car[_ ]?paint/;
var GENERIC_MAP = /^(black|grey|gray|white|null|dark|blank|metal_detail|pure_black|black_glass)(\.|$)/i;
var NON_PAINT_MAP = /glass|window|rim|tyre|tire|plate|interior|cockpit|seat|leather|mirror|light|lamp|disc|disk/i;
function isFuelTank(mesh) {
	const n = partBlob(mesh);
	return TANK.test(n) && !TANK_SKIP.test(n);
}
function isRollbar(mesh) {
	const n = partBlob(mesh);
	const tex = textureName(mesh);
	if (ANTI_ROLL.test(n)) return false;
	if (ROLLBAR_SKIP.test(n)) return false;
	if (ROLLBAR.test(n)) return true;
	if (/roll[_ -]?bar|roll[_ -]?cage|rollbar|rollcage/.test(tex)) return true;
	return false;
}
function isTubeChassis(mesh) {
	const mat = materialName(mesh);
	const meshN = meshName(mesh);
	const tex = textureName(mesh);
	if (INTERIOR.test(mat) || INTERIOR.test(meshN) || GLASS.test(mat + " " + meshN) || LIGHT.test(mat + " " + meshN)) return false;
	if (BODY_CHASSIS.test(mat) || /car[_-]?chassis/.test(tex)) return false;
	if (CHASSIS_MAP.test(tex)) return true;
	if (/^(chassis|chasis|telaio)(_material)?$/.test(mat)) return true;
	if (/^(chassis|chasis|telaio)$/.test(meshN)) return true;
	if (/^chassisrail/.test(meshN) || /^chasis_/.test(meshN)) return !/paint|skin|livery|carpaint/.test(mat);
	return false;
}
function isBodyPaint(mesh) {
	const mat = materialName(mesh);
	const meshN = meshName(mesh);
	const shader = shaderName(mesh);
	const tex = textureName(mesh);
	if (BODY.test(mat) || BODY.test(meshN) || mat === "skin") return true;
	if (PAINT_SHADER.test(shader) && !INTERIOR.test(mat) && !GLASS.test(mat + " " + meshN) && !LIGHT.test(mat)) return true;
	if (tex && PAINT_MAP.test(tex) && !INTERIOR.test(mat) && !TRIM.test(mat) && !GLASS.test(mat) && !LIGHT.test(mat) && !ALLOY.test(mat) && !CALIPER.test(mat)) return true;
	return false;
}
/** One category per mesh: plate, calipers, tyre, glass, interior, alloys, exterior, trim, rollbar, chassis, tank, or skip. */
function classifyPart(mesh) {
	const n = partBlob(mesh);
	if (!n && !textureName(mesh) && !shaderName(mesh)) return "skip";
	if (PLATE.test(n) && !/screw|bolt|metal/.test(n)) return "plate";
	if (/defrost/.test(n)) return "skip";
	if (/exhaust|akrapovic|muffler|silencer|scarico/.test(n)) return "skip";
	if (isFuelTank(mesh)) return "tank";
	if (isTubeChassis(mesh)) return "chassis";
	if (/fiberglass|fibre.?glass/.test(n)) return "exterior";
	if (/painted.?metal/.test(n) && !/black|gray|grey/.test(n)) return "exterior";
	if (CALIPER.test(n)) return "calipers";
	if (isRollbar(mesh)) return "rollbar";
	if (FRAME.test(n)) return "trim";
	if (LIGHT.test(n) || LIGHT_GLASS.test(n) && GLASS.test(n)) return "skip";
	if (GLASS.test(n) && !/black_?glass/.test(n)) return "glass";
	if (isBodyPaint(mesh) && !INTERIOR.test(materialName(mesh))) return "exterior";
	if (INTERIOR.test(n)) return CABIN_SKIP.test(n) ? "skip" : "interior";
	if (TYRE.test(n) && !/steer|sw_|int_/.test(n)) return "tyre";
	if (ALLOY.test(n) && !/steer|sw_|st_wheel|steering/.test(n)) return RIM_LOGO.test(n) || RIM_LOGO.test(textureName(mesh)) ? "skip" : "alloys";
	if (/rim|wheel|cerchi|disc|disk/i.test(textureName(mesh)) && !TYRE.test(n) && !CALIPER.test(n) && !/steer|sw_|st_wheel|steering/.test(n)) return RIM_LOGO.test(n) || RIM_LOGO.test(textureName(mesh)) ? "skip" : "alloys";
	if (BODY.test(n) || isBodyPaint(mesh)) return "exterior";
	if (TRIM.test(n)) return "trim";
	if (/undercarriage|collider|screw|bolt|sottoscocca/.test(n)) return "skip";
	return "skip";
}
var GENERIC = GENERIC_MAP;
/** Whether a diffuse map can be tinted for one colour category. */
function keepCategoryMap(category, owners, mapName) {
	const name = String(mapName || "");
	if (!name || /^null\./i.test(name)) return false;
	const others = [...owners || []].filter((cat) => cat !== category);
	if (!others.length) return true;
	if (GENERIC.test(name) && category !== "exterior") return false;
	if (category === "interior") return false;
	if (category === "exterior") {
		if (others.every((cat) => cat === "skip" || cat === "trim" || cat === "plate")) return true;
		return !NON_PAINT_MAP.test(name);
	}
	if (category === "trim" || category === "rollbar" || category === "alloys" || category === "calipers" || category === "glass" || category === "plate" || category === "chassis" || category === "tank") return others.every((cat) => cat === "skip");
	return false;
}
function collectOwners(meshes) {
	const owners = /* @__PURE__ */ new Map();
	const rows = [];
	for (const mesh of meshes) {
		const name = mesh.userData?.diffuse || mesh.userData?.paint?.map?.name || mesh.material?.map?.name;
		if (!name) continue;
		const key = String(name).split(/[\\/]/).pop();
		const cat = classifyPart(mesh);
		const lower = key.toLowerCase();
		if (!owners.has(lower)) owners.set(lower, /* @__PURE__ */ new Set());
		owners.get(lower).add(cat);
		rows.push({
			key,
			lower,
			cat,
			mesh
		});
	}
	return {
		owners,
		rows
	};
}
/** Diffuse texture file names used by meshes in one colour category. */
function categoryMaps(root, category) {
	const meshes = [];
	root?.traverse?.((mesh) => {
		if (mesh?.isMesh) meshes.push(mesh);
	});
	const { owners, rows } = collectOwners(meshes);
	const maps = /* @__PURE__ */ new Map();
	for (const row of rows) {
		if (row.cat !== category) continue;
		if (!keepCategoryMap(category, owners.get(row.lower), row.key)) continue;
		if (!maps.has(row.lower)) maps.set(row.lower, row.key);
	}
	return [...maps.values()];
}
// src/renderer/src/components/showroom/plate.js
var fontReady = null;
function loadPlateFont() {
	if (fontReady) return fontReady;
	fontReady = (async () => {
		try {
			if (typeof FontFace === "function" && LicensePlate_default) {
				const face = new FontFace("ApexLicensePlate", `url(${LicensePlate_default})`);
				await face.load();
				document.fonts.add(face);
				return "ApexLicensePlate";
			}
		} catch {}
		return "Arial Black, Arial, sans-serif";
	})();
	return fontReady;
}
function bytesToBase64(bytes) {
	let bin = "";
	const chunk = 32768;
	for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
	return btoa(bin);
}
function ddsDataUrl(rgba, width, height) {
	return "data:application/octet-stream;base64," + bytesToBase64(encodeDDS(rgba, width, height));
}
function fitFont(ctx, text, font, maxWidth, start) {
	let size = start;
	ctx.font = `bold ${size}px ${font}`;
	while (size > 18 && ctx.measureText(text).width > maxWidth) {
		size -= 2;
		ctx.font = `bold ${size}px ${font}`;
	}
	return size;
}
/** Draw a plate that fills the original Plate_D canvas. */
async function drawPlateCanvas({ text, style, bg, fg, width, height }) {
	const w = Math.max(64, width | 0), h = Math.max(32, height | 0);
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext("2d");
	const label = String(text || "APEX").toUpperCase().slice(0, 12);
	const font = await loadPlateFont();
	ctx.fillStyle = bg || "#111111";
	ctx.fillRect(0, 0, w, h);
	ctx.strokeStyle = "rgba(255,255,255,0.35)";
	ctx.lineWidth = Math.max(2, Math.round(h * .04));
	ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - ctx.lineWidth * 2, h - ctx.lineWidth * 2);
	let textX = w / 2;
	if (style === "eu") {
		const band = Math.round(w * .12);
		ctx.fillStyle = "#003399";
		ctx.fillRect(0, 0, band, h);
		ctx.fillStyle = "#ffcc00";
		ctx.font = `bold ${Math.round(h * .22)}px ${font}`;
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.fillText("EU", band / 2, h * .62);
		textX = band + (w - band) / 2;
	} else if (style === "us") {
		ctx.strokeStyle = "#111";
		ctx.lineWidth = Math.max(4, Math.round(h * .06));
		ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - ctx.lineWidth * 2, h - ctx.lineWidth * 2);
	} else if (style === "jp") {
		ctx.fillStyle = "#1a5f1a";
		ctx.fillRect(0, 0, w, Math.round(h * .22));
		ctx.fillStyle = "#fff";
		ctx.font = `bold ${Math.round(h * .14)}px ${font}`;
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.fillText("JAPAN", w / 2, h * .12);
	}
	fitFont(ctx, label, font, style === "eu" ? w * .78 : w * .88, Math.round(h * .62));
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.lineJoin = "round";
	ctx.strokeStyle = "#000";
	ctx.lineWidth = Math.max(3, Math.round(h * .045));
	const textY = style === "jp" ? h * .6 : h * .54;
	ctx.strokeText(label, textX, textY);
	ctx.fillStyle = fg || "#f2f2f2";
	ctx.fillText(label, textX, textY);
	return canvas;
}
function canvasRGBA(canvas) {
	return canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
}
/** Simple plate normal map: flat blue with raised lettering. */
function plateNormalCanvas(diffuse) {
	const w = diffuse.width, h = diffuse.height;
	const src = diffuse.getContext("2d").getImageData(0, 0, w, h).data;
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext("2d");
	const out = ctx.createImageData(w, h);
	const lum = (x, y) => {
		const i = (Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 4;
		return (src[i] * .3 + src[i + 1] * .5 + src[i + 2] * .2) / 255;
	};
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		const dx = lum(x + 1, y) - lum(x - 1, y);
		const dy = lum(x, y + 1) - lum(x, y - 1);
		const i = (y * w + x) * 4;
		out.data[i] = Math.max(0, Math.min(255, Math.round(128 - dx * 90)));
		out.data[i + 1] = Math.max(0, Math.min(255, Math.round(128 - dy * 90)));
		out.data[i + 2] = 255;
		out.data[i + 3] = 255;
	}
	ctx.putImageData(out, 0, 0);
	return canvas;
}
// src/renderer/src/components/showroom/assets/apex.svg
var apex_default = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDI0IiBoZWlnaHQ9IjEwMjQiIHZpZXdCb3g9IjAgMCAxMDI0IDEwMjQiPg0KICA8ZGVmcz4NCiAgICA8bGluZWFyR3JhZGllbnQgaWQ9ImciIHgxPSIwIiB5MT0iMCIgeDI9IjEiIHkyPSIxIj48c3RvcCBvZmZzZXQ9IjAiIHN0b3AtY29sb3I9IiNmZjJkNTUiLz48c3RvcCBvZmZzZXQ9IjAuNiIgc3RvcC1jb2xvcj0iI2ZmNWEzNiIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iI2ZmOWExYSIvPjwvbGluZWFyR3JhZGllbnQ+DQogICAgPGxpbmVhckdyYWRpZW50IGlkPSJiZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMCIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCIgc3RvcC1jb2xvcj0iIzE1MTkyNSIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzA2MDcwYiIvPjwvbGluZWFyR3JhZGllbnQ+DQogIDwvZGVmcz4NCiAgPHJlY3QgeD0iMzIiIHk9IjMyIiB3aWR0aD0iOTYwIiBoZWlnaHQ9Ijk2MCIgcng9IjIyMCIgZmlsbD0idXJsKCNiZykiLz4NCiAgPHJlY3QgeD0iMzIiIHk9IjMyIiB3aWR0aD0iOTYwIiBoZWlnaHQ9Ijk2MCIgcng9IjIyMCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSJ1cmwoI2cpIiBzdHJva2Utd2lkdGg9IjEwIiBvcGFjaXR5PSIwLjYiLz4NCiAgPHBhdGggZD0iTTIzMiA2NjAgQTMwMCAzMDAgMCAwIDEgNzkyIDY2MCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utb3BhY2l0eT0iMC4xMiIgc3Ryb2tlLXdpZHRoPSI2NCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+DQogIDxwYXRoIGQ9Ik0yMzIgNjYwIEEzMDAgMzAwIDAgMCAxIDY5MCA0MTIiIGZpbGw9Im5vbmUiIHN0cm9rZT0idXJsKCNnKSIgc3Ryb2tlLXdpZHRoPSI2NCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+DQogIDxsaW5lIHgxPSI1MTIiIHkxPSI2NDAiIHgyPSI2OTAiIHkyPSI0NDAiIHN0cm9rZT0iI2ZmZiIgc3Ryb2tlLXdpZHRoPSIzNCIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+DQogIDxjaXJjbGUgY3g9IjUxMiIgY3k9IjY0MCIgcj0iNTIiIGZpbGw9IiNmZmYiLz4NCiAgPHRleHQgeD0iNTEyIiB5PSI4NTAiIGZvbnQtZmFtaWx5PSJEZWphVnUgU2FucyIgZm9udC13ZWlnaHQ9ImJvbGQiIGZvbnQtc3R5bGU9Iml0YWxpYyIgZm9udC1zaXplPSIxMzIiIGZpbGw9IiNmZmYiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGxldHRlci1zcGFjaW5nPSI4Ij5BUEVYPC90ZXh0Pg0KPC9zdmc+DQo=";
// src/renderer/src/components/showroom/shop.js
var credits = (n) => Math.round(n).toLocaleString("en-US") + " Apex coins";
var tuning = {
	bespoke: [["wall", "Wall paint"], ["trim", "Trim colour"]],
	rgb: [
		["beam", "Key light"],
		["rim", "Rim light"],
		[
			"intensity",
			"Intensity",
			15,
			180
		]
	],
	resin: [["resin", "Floor colour"], [
		"finish",
		"Gloss",
		0,
		100
	]]
};
var tabs = {
	theme: "Schemes",
	light: "Lighting",
	floor: "Floor",
	furniture: "Furniture"
};
var details = {
	original: "Standard factory bay finish.",
	marine: "+3% race prize money from pro paddock presentation.",
	rosso: "+4% sponsor retainers from works-style branding.",
	racing: "+4% race prize money from heritage prestige.",
	ice: "−5% routine maintenance & repair costs (clean-room bay).",
	champ: "+6% race & championship prize money.",
	bespoke: "−15% livery costs & +5% sponsor retainers; custom wall and accent colours.",
	day: "Standard workshop daylight.",
	amber: "+5% training XP from focused evening prep.",
	blue: "−4% repair & inspection costs (high-CRI bay lighting).",
	crimson: "+5% session performance payouts.",
	uv: "−6% repair costs (UV crack & fluid leak detection).",
	rgb: "+8% sponsor retainers & +5% session payouts; independent RGB lighting.",
	basalt: "Standard workshop floor.",
	slate: "−4% routine maintenance & repair costs.",
	pearl: "−5% repair costs (instant fluid-leak spotting).",
	copper: "+4% sponsor retainers.",
	grid: "+5% race prize money (classic race bay).",
	resin: "−8% repair & maintenance costs & +5% training XP; custom epoxy finish.",
	cabinet: "+10% sponsor retainers & +1 reputation per trophy won; backlit display for your silverware.",
	lounge: "+8% sponsor retainers & +15% off-season sponsor signing bonuses; hospitality lounge.",
	racks: "−10% tyre set costs & +2 tyre stock capacity; wheel & tyre display.",
	bench: "−10% car repair & maintenance costs (stacks with Parts store & Mechanic)."
};
function openShop(root, env, profile = demoProfile(), focus, notify) {
	const trigger = root.querySelector("[data-cmd=shop]");
	const panel = document.createElement("aside");
	panel.className = "apx-shop";
	panel.hidden = true;
	panel.setAttribute("aria-label", "Showroom upgrades");
	root.appendChild(panel);
	panel.innerHTML = `<div class="as-heading"><div><small>APEX &nbsp; / &nbsp; STUDIO</small><h2>Customise</h2></div><button data-act="close" aria-label="Close upgrades">✕</button></div><div class="as-funds"><span></span><b></b></div><div class="as-tabs">${Object.entries(tabs).map(([k, v]) => `<button data-tab="${k}">${v}</button>`).join("")}</div><div class="as-items"></div><div class="as-action"></div>`;
	const get = (q) => panel.querySelector(q);
	let state = profile.read(), category = "theme", picked = "", edits = {}, confirming = false, locked = false;
	function reset() {
		confirming = false;
		edits = {};
		picked = "";
		env.apply(state.look);
	}
	function show(val) {
		if (locked) return;
		state = profile.read();
		reset();
		panel.hidden = !val;
		trigger.setAttribute("aria-expanded", String(val));
		root.classList.toggle("apx-editing", val);
		if (val) {
			render();
			get("[data-act=close]").focus();
		} else {
			focus("Hero");
			trigger.focus();
		}
	}
	function preview() {
		if (!picked) {
			env.apply(state.look);
			return;
		}
		env.apply(changeLook(state.look, picked, edits));
	}
	function render() {
		get(".as-funds span").textContent = profile.label;
		get(".as-funds b").textContent = credits(state.balance);
		for (const tab of panel.querySelectorAll("[data-tab]")) tab.setAttribute("aria-pressed", String(tab.dataset.tab === category));
		get(".as-items").innerHTML = catalog.filter((i) => i.slot === category).map((i) => {
			const applied = equipped(state.look, i.id), own = state.owned.includes(i.id);
			const fill = i.accent ? `linear-gradient(125deg,${i.color} 60%,${i.accent} 61%)` : i.color;
			return `<button data-item="${i.id}" aria-pressed="${picked === i.id}" data-locked="${own ? "0" : "1"}"><i style="background:${fill}"></i><span>${i.name}</span><b class="${applied ? "as-on" : ""}">${applied ? "✓ Fitted" : own ? "Owned" : "Locked · " + credits(i.price)}</b></button>`;
		}).join("");
		actions();
	}
	function actions() {
		const area = get(".as-action");
		if (!picked) {
			area.innerHTML = "<span class=\"as-hint\">Select a finish or furnishing for a free preview. Purchases are permanent and can be fitted again at no cost.</span>";
			return;
		}
		const item = lookup(picked), cost = state.owned.includes(picked) ? 0 : item.price, on = equipped(state.look, picked), poor = cost > state.balance;
		const controls = (tuning[picked] || []).map(([key, title, min, max]) => {
			const v = edits[key] ?? state.look[key];
			return `<label><span>${title}</span><input aria-label="${title}" type="${min !== void 0 ? "range" : "color"}" ${min !== void 0 ? `min="${min}" max="${max}"` : ""} value="${v}" data-tune="${key}"/><output>${min !== void 0 ? v + "%" : v}</output></label>`;
		}).join("");
		area.innerHTML = confirming ? `<div class="as-summary">Unlock <b>${item.name}</b> for ${credits(cost)}?<br>Balance after purchase: <b>${credits(state.balance - cost)}</b></div><div class="as-row"><button data-act="back">Cancel</button><button data-act="commit" class="apx-hot">Confirm unlock</button></div>` : `<div class="as-summary"><small>${cost ? "LOCKED" : "PREVIEW"}</small> ${cost ? "Unlock this with Apex coins before it can be fitted. " : ""}${details[picked] || item.name}</div>${controls}<div class="as-row"><button data-act="reset">Revert</button><button data-act="${cost ? "buy" : "commit"}" class="apx-hot" ${poor ? "disabled" : ""}>${poor ? credits(cost - state.balance) + " short" : cost ? "Unlock · " + credits(cost) : category === "furniture" && on ? "Remove" : on ? "Save finish" : "Fit upgrade"}</button></div>`;
	}
	panel.addEventListener("input", (e) => {
		let key = e.target.dataset.tune;
		if (!key || locked) return;
		let slider = e.target.type === "range";
		edits[key] = slider ? Number(e.target.value) : e.target.value;
		e.target.nextElementSibling.textContent = slider ? e.target.value + "%" : e.target.value;
		preview();
	});
	panel.addEventListener("click", async (e) => {
		const b = e.target.closest("button");
		if (!b || locked) return;
		const { act, tab, item } = b.dataset;
		if (tab) {
			reset();
			category = tab;
			focus("Hero");
			render();
			return;
		}
		if (item) {
			reset();
			picked = item;
			preview();
			focus(category === "furniture" ? item : "Hero");
			render();
			return;
		}
		if (act === "close") show(false);
		if (act === "reset") {
			reset();
			focus("Hero");
			render();
		}
		if (act === "back") {
			confirming = false;
			actions();
		}
		if (act === "buy") {
			confirming = true;
			actions();
		}
		if (act === "commit" && picked) {
			locked = true;
			b.disabled = true;
			try {
				const name = lookup(picked).name;
				state = await profile.commit(picked, edits, confirming);
				const cost = state.cost;
				const fitted = equipped(state.look, picked);
				reset();
				render();
				notify(`${name} ${cost ? "purchased · " + credits(cost) : fitted ? "fitted" : "removed"}`);
			} catch (err) {
				state = profile.read();
				reset();
				render();
				notify(err.message || "Purchase failed.", true);
			} finally {
				locked = false;
			}
		}
	});
	env.apply(state.look);
	env.ready.then(() => {
		if (root.isConnected) preview();
	});
	return {
		toggle: () => show(panel.hidden),
		get visible() {
			return !panel.hidden;
		},
		close: () => show(false)
	};
}
// src/renderer/src/components/showroom/setupPreview.js
var WHEEL = /^WHEEL_(LF|RF|LR|RR)$/i;
var WING = /wing|spoiler|alerone|rear_wing|front_wing/i;
var CORNER = /(^|[^a-z])(LF|RF|LR|RR)([^a-z]|$)|_?(LF|RF|LR|RR)\d*$/i;
var UNSPRUNG_DUMMY = /^(WHEEL|HUB|DISC|DISK|CALIPER|TYRE|TIRE|RIM)_(LF|RF|LR|RR)$/i;
var NOT_UNSPRUNG = /blur|light|lamp|steer|interior|^int[_ ]/i;
var SETUP_DEFAULTS = {
	compound: "SM",
	ride: 50,
	camber: -1.8,
	wingFront: 1,
	wingRear: 3
};
function isUnsprungNode(o) {
	const n = String(o?.name || "").trim();
	if (!n || NOT_UNSPRUNG.test(n)) return false;
	if (UNSPRUNG_DUMMY.test(n)) return true;
	if (/caliper/i.test(n)) return true;
	if (/(disc|disk|rotor)/i.test(n) && CORNER.test(n)) return true;
	if (/hub/i.test(n) && CORNER.test(n) && !/^BASE_HUB/i.test(n)) return true;
	return false;
}
/** Top-most unsprung roots: a candidate that sits under another candidate is skipped so it is never shifted twice. */
function findUnsprungRoots(car) {
	const roots = [];
	car.traverse((o) => {
		if (o === car || !isUnsprungNode(o)) return;
		for (let p = o.parent; p && p !== car.parent; p = p.parent) if (isUnsprungNode(p)) return;
		roots.push(o);
	});
	return roots;
}
var _inv = new Matrix4();
var _a = new Vector3();
var _b = new Vector3();
var _wp = new Vector3();
var _rz = new Matrix4();
var _qd = new Quaternion();
function setLocalTranslation(o, v) {
	o.position.copy(v);
	o.matrix.setPosition(o.position);
	o.matrixWorldNeedsUpdate = true;
}
function rememberSetupPose(car) {
	if (!car || car.userData.setupPose) return;
	const pose = {
		body: [],
		wheels: [],
		wings: [],
		unsprung: []
	};
	car.traverse((o) => {
		if (WHEEL.test(o.name)) pose.wheels.push({
			o,
			rot: o.rotation.clone(),
			quat: o.quaternion.clone(),
			pos: o.position.clone(),
			matrix: o.matrix.clone()
		});
		else if (o.isMesh && WING.test(o.name)) pose.wings.push({
			o,
			rot: o.rotation.clone()
		});
	});
	car.userData.setupPose = pose;
	car.userData.setupBaseY = car.position.y;
	car.updateMatrixWorld(true);
	for (const o of findUnsprungRoots(car)) pose.unsprung.push({
		o,
		pos: o.position.clone(),
		translation: new Vector3().setFromMatrixPosition(o.matrix),
		worldY: o.getWorldPosition(_wp).y
	});
}
/** Move a world-space vertical offset into the node's parent local space and add it to its base translation. */
function shiftWorldY(entry, deltaY) {
	const o = entry.o;
	const base = entry.translation;
	if (!deltaY) {
		setLocalTranslation(o, base);
		return;
	}
	const parent = o.parent;
	let local;
	if (parent) {
		parent.updateWorldMatrix(true, false);
		_inv.copy(parent.matrixWorld).invert();
		_a.set(0, 0, 0).applyMatrix4(_inv);
		_b.set(0, deltaY, 0).applyMatrix4(_inv);
		local = _b.sub(_a);
	} else local = _b.set(0, deltaY, 0);
	setLocalTranslation(o, _wp.copy(base).add(local));
}
function applySetupPreview(car, setup) {
	if (!car) return;
	rememberSetupPose(car);
	const pose = car.userData.setupPose;
	const ride = Number(setup?.ride ?? SETUP_DEFAULTS.ride);
	const camber = Number(setup?.camber ?? SETUP_DEFAULTS.camber);
	const wingRear = Number(setup?.wingRear ?? SETUP_DEFAULTS.wingRear);
	const wingFront = Number(setup?.wingFront ?? SETUP_DEFAULTS.wingFront);
	const compound = setup?.compound ?? SETUP_DEFAULTS.compound;
	const lift = Number.isFinite(ride) ? (ride - 50) * .0012 : 0;
	car.position.y = (car.userData.setupBaseY ?? 0) + lift;
	car.updateMatrixWorld(true);
	for (const entry of pose.unsprung) setLocalTranslation(entry.o, entry.translation);
	car.updateMatrixWorld(true);
	for (const entry of pose.unsprung) {
		const currentY = entry.o.getWorldPosition(_wp).y;
		shiftWorldY(entry, entry.worldY - currentY);
	}
	car.updateMatrixWorld(true);
	for (const w of pose.wheels) {
		const o = w.o;
		o.rotation.copy(w.rot);
		const side = /L$/i.test(o.name) || /LF|LR/i.test(o.name) ? 1 : -1;
		o.rotation.z += side * camber * Math.PI / 180;
		if (w.matrix) {
			o.matrix.copy(w.matrix);
			_qd.copy(w.quat).invert().multiply(o.quaternion);
			if (Math.abs(_qd.w) < 1 - 1e-12) o.matrix.multiply(_rz.makeRotationFromQuaternion(_qd));
			o.matrix.setPosition(o.position);
			o.matrixWorldNeedsUpdate = true;
		}
	}
	for (const wing of pose.wings) {
		wing.o.rotation.copy(wing.rot);
		const front = /front|fw|wing_1|wing1/i.test(wing.o.name);
		wing.o.rotation.x += (front ? wingFront : wingRear) * .035;
	}
	car.traverse((o) => {
		if (!o.isMesh || !o.material) return;
		const n = `${o.name} ${o.material.name || ""}`.toLowerCase();
		if (!/tyre|tire|gomma/.test(n)) return;
		const mats = Array.isArray(o.material) ? o.material : [o.material];
		for (const m of mats) {
			if (!m.userData.tyreBase) m.userData.tyreBase = {
				roughness: m.roughness ?? .8,
				color: m.color?.clone?.()
			};
			const base = m.userData.tyreBase;
			if (compound === "WET") {
				m.roughness = .55;
				m.color?.set("#2a3340");
			} else if (compound === "ST") {
				m.roughness = .72;
				m.color?.set("#3a342c");
			} else {
				m.roughness = compound === "H" ? .9 : .78;
				if (base.color) m.color?.copy(base.color);
			}
			m.needsUpdate = true;
		}
	});
}
// node_modules/three/examples/jsm/geometries/DecalGeometry.js
/**
* This class can be used to create a decal mesh that serves different kinds of purposes e.g.
* adding unique details to models, performing dynamic visual environmental changes or covering seams.
*
* Please not that decal projections can be distorted when used around corners. More information at
* this GitHub issue: [Decal projections without distortions](https://github.com/mrdoob/three.js/issues/21187).
*
* Reference: [How to project decals](http://blog.wolfire.com/2009/06/how-to-project-decals/)
*
* ```js
* const geometry = new DecalGeometry( mesh, position, orientation, size );
* const material = new THREE.MeshBasicMaterial( { color: 0x00ff00 } );
* const mesh = new THREE.Mesh( geometry, material );
* scene.add( mesh );
* ```
*
* @augments BufferGeometry
* @three_import import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
*/
var DecalGeometry = class extends BufferGeometry {
	/**
	* Constructs a new decal geometry.
	*
	* @param {Mesh} [mesh] - The base mesh the decal should be projected on.
	* @param {Vector3} [position] - The position of the decal projector.
	* @param {Euler} [orientation] - The orientation of the decal projector.
	* @param {Vector3} [size] - The scale of the decal projector.
	*/
	constructor(mesh = new Mesh(), position = new Vector3(), orientation = new Euler(), size = new Vector3(1, 1, 1)) {
		super();
		const vertices = [];
		const normals = [];
		const uvs = [];
		const plane = new Vector3();
		const normalMatrix = new Matrix3().getNormalMatrix(mesh.matrixWorld);
		const projectorMatrix = new Matrix4();
		projectorMatrix.makeRotationFromEuler(orientation);
		projectorMatrix.setPosition(position);
		const projectorMatrixInverse = new Matrix4();
		projectorMatrixInverse.copy(projectorMatrix).invert();
		generate();
		this.setAttribute("position", new Float32BufferAttribute(vertices, 3));
		this.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
		if (normals.length > 0) this.setAttribute("normal", new Float32BufferAttribute(normals, 3));
		function generate() {
			let decalVertices = [];
			const vertex = new Vector3();
			const normal = new Vector3();
			const geometry = mesh.geometry;
			const positionAttribute = geometry.attributes.position;
			const normalAttribute = geometry.attributes.normal;
			if (geometry.index !== null) {
				const index = geometry.index;
				for (let i = 0; i < index.count; i++) {
					vertex.fromBufferAttribute(positionAttribute, index.getX(i));
					if (normalAttribute) {
						normal.fromBufferAttribute(normalAttribute, index.getX(i));
						pushDecalVertex(decalVertices, vertex, normal);
					} else pushDecalVertex(decalVertices, vertex);
				}
			} else {
				if (positionAttribute === void 0) return;
				for (let i = 0; i < positionAttribute.count; i++) {
					vertex.fromBufferAttribute(positionAttribute, i);
					if (normalAttribute) {
						normal.fromBufferAttribute(normalAttribute, i);
						pushDecalVertex(decalVertices, vertex, normal);
					} else pushDecalVertex(decalVertices, vertex);
				}
			}
			decalVertices = clipGeometry(decalVertices, plane.set(1, 0, 0));
			decalVertices = clipGeometry(decalVertices, plane.set(-1, 0, 0));
			decalVertices = clipGeometry(decalVertices, plane.set(0, 1, 0));
			decalVertices = clipGeometry(decalVertices, plane.set(0, -1, 0));
			decalVertices = clipGeometry(decalVertices, plane.set(0, 0, 1));
			decalVertices = clipGeometry(decalVertices, plane.set(0, 0, -1));
			for (let i = 0; i < decalVertices.length; i++) {
				const decalVertex = decalVertices[i];
				uvs.push(.5 + decalVertex.position.x / size.x, .5 + decalVertex.position.y / size.y);
				decalVertex.position.applyMatrix4(projectorMatrix);
				vertices.push(decalVertex.position.x, decalVertex.position.y, decalVertex.position.z);
				if (decalVertex.normal !== null) normals.push(decalVertex.normal.x, decalVertex.normal.y, decalVertex.normal.z);
			}
		}
		function pushDecalVertex(decalVertices, vertex, normal = null) {
			vertex.applyMatrix4(mesh.matrixWorld);
			vertex.applyMatrix4(projectorMatrixInverse);
			if (normal) {
				normal.applyNormalMatrix(normalMatrix);
				decalVertices.push(new DecalVertex(vertex.clone(), normal.clone()));
			} else decalVertices.push(new DecalVertex(vertex.clone()));
		}
		function clipGeometry(inVertices, plane) {
			const outVertices = [];
			const s = .5 * Math.abs(size.dot(plane));
			for (let i = 0; i < inVertices.length; i += 3) {
				let total = 0;
				let nV1;
				let nV2;
				let nV3;
				let nV4;
				const d1 = inVertices[i + 0].position.dot(plane) - s;
				const d2 = inVertices[i + 1].position.dot(plane) - s;
				const d3 = inVertices[i + 2].position.dot(plane) - s;
				const v1Out = d1 > 0;
				const v2Out = d2 > 0;
				const v3Out = d3 > 0;
				total = (v1Out ? 1 : 0) + (v2Out ? 1 : 0) + (v3Out ? 1 : 0);
				switch (total) {
					case 0:
						outVertices.push(inVertices[i]);
						outVertices.push(inVertices[i + 1]);
						outVertices.push(inVertices[i + 2]);
						break;
					case 1:
						if (v1Out) {
							nV1 = inVertices[i + 1];
							nV2 = inVertices[i + 2];
							nV3 = clip(inVertices[i], nV1, plane, s);
							nV4 = clip(inVertices[i], nV2, plane, s);
						}
						if (v2Out) {
							nV1 = inVertices[i];
							nV2 = inVertices[i + 2];
							nV3 = clip(inVertices[i + 1], nV1, plane, s);
							nV4 = clip(inVertices[i + 1], nV2, plane, s);
							outVertices.push(nV3);
							outVertices.push(nV2.clone());
							outVertices.push(nV1.clone());
							outVertices.push(nV2.clone());
							outVertices.push(nV3.clone());
							outVertices.push(nV4);
							break;
						}
						if (v3Out) {
							nV1 = inVertices[i];
							nV2 = inVertices[i + 1];
							nV3 = clip(inVertices[i + 2], nV1, plane, s);
							nV4 = clip(inVertices[i + 2], nV2, plane, s);
						}
						outVertices.push(nV1.clone());
						outVertices.push(nV2.clone());
						outVertices.push(nV3);
						outVertices.push(nV4);
						outVertices.push(nV3.clone());
						outVertices.push(nV2.clone());
						break;
					case 2:
						if (!v1Out) {
							nV1 = inVertices[i].clone();
							nV2 = clip(nV1, inVertices[i + 1], plane, s);
							nV3 = clip(nV1, inVertices[i + 2], plane, s);
							outVertices.push(nV1);
							outVertices.push(nV2);
							outVertices.push(nV3);
						}
						if (!v2Out) {
							nV1 = inVertices[i + 1].clone();
							nV2 = clip(nV1, inVertices[i + 2], plane, s);
							nV3 = clip(nV1, inVertices[i], plane, s);
							outVertices.push(nV1);
							outVertices.push(nV2);
							outVertices.push(nV3);
						}
						if (!v3Out) {
							nV1 = inVertices[i + 2].clone();
							nV2 = clip(nV1, inVertices[i], plane, s);
							nV3 = clip(nV1, inVertices[i + 1], plane, s);
							outVertices.push(nV1);
							outVertices.push(nV2);
							outVertices.push(nV3);
						}
				}
			}
			return outVertices;
		}
		function clip(v0, v1, p, s) {
			const d0 = v0.position.dot(p) - s;
			const s0 = d0 / (d0 - (v1.position.dot(p) - s));
			const position = new Vector3(v0.position.x + s0 * (v1.position.x - v0.position.x), v0.position.y + s0 * (v1.position.y - v0.position.y), v0.position.z + s0 * (v1.position.z - v0.position.z));
			let normal = null;
			if (v0.normal !== null && v1.normal !== null) normal = new Vector3(v0.normal.x + s0 * (v1.normal.x - v0.normal.x), v0.normal.y + s0 * (v1.normal.y - v0.normal.y), v0.normal.z + s0 * (v1.normal.z - v0.normal.z));
			return new DecalVertex(position, normal);
		}
	}
};
var DecalVertex = class {
	constructor(position, normal = null) {
		this.position = position;
		this.normal = normal;
	}
	clone() {
		const position = this.position.clone();
		const normal = this.normal !== null ? this.normal.clone() : null;
		return new this.constructor(position, normal);
	}
};
// src/renderer/src/components/showroom/kn5Writer.js
var encoder = new TextEncoder();
var Writer = class {
	constructor(initialSize = 65536) {
		this.buf = new Uint8Array(initialSize);
		this.view = new DataView(this.buf.buffer);
		this.pos = 0;
	}
	ensure(extra) {
		if (this.pos + extra <= this.buf.length) return;
		let next = this.buf.length;
		while (next < this.pos + extra) next *= 2;
		const grown = new Uint8Array(next);
		grown.set(this.buf.subarray(0, this.pos));
		this.buf = grown;
		this.view = new DataView(this.buf.buffer);
	}
	u8(v) {
		this.ensure(1);
		this.view.setUint8(this.pos++, v & 255);
	}
	u16(v) {
		this.ensure(2);
		this.view.setUint16(this.pos, v & 65535, true);
		this.pos += 2;
	}
	u32(v) {
		this.ensure(4);
		this.view.setUint32(this.pos, v >>> 0, true);
		this.pos += 4;
	}
	f32(v) {
		this.ensure(4);
		this.view.setFloat32(this.pos, v, true);
		this.pos += 4;
	}
	bytes(arr) {
		this.ensure(arr.length);
		this.buf.set(arr, this.pos);
		this.pos += arr.length;
	}
	str(s) {
		const b = encoder.encode(String(s || ""));
		this.u32(b.length);
		this.bytes(b);
	}
	finish() {
		return this.buf.slice(0, this.pos);
	}
};
/**
* Build an Assetto Corsa KN5 v5 binary buffer.
* @param {{
*   rootName?: string,
*   textures: { name: string, bytes: Uint8Array }[],
*   materials: { name: string, shader?: string, blend?: number, alphaTest?: number, depthMode?: number, diffuseTex: string, props?: [string, number][] }[],
*   meshes: { name: string, positions: Float32Array, normals: Float32Array, uvs: Float32Array, indices: Uint16Array, matId: number, transparent?: boolean, castShadow?: boolean }[]
* }} spec
* @returns {Uint8Array}
*/
function buildKn5(spec) {
	const w = new Writer(131072);
	w.bytes(encoder.encode("sc6969"));
	w.u32(5);
	const textures = spec.textures || [];
	w.u32(textures.length);
	for (const t of textures) {
		w.u32(1);
		w.str(t.name);
		w.u32(t.bytes.length);
		w.bytes(t.bytes);
	}
	const materials = spec.materials || [];
	w.u32(materials.length);
	const zero36 = /* @__PURE__ */ new Uint8Array(36);
	for (const m of materials) {
		w.str(m.name);
		w.str(m.shader || "ksPerPixel");
		w.u8(m.blend ?? 0);
		w.u8(m.alphaTest ?? 0);
		w.u32(m.depthMode ?? 0);
		const props = m.props || [
			["ksAmbient", .45],
			["ksDiffuse", .92],
			["ksSpecular", .25],
			["ksSpecularEXP", 32]
		];
		w.u32(props.length);
		for (const [k, v] of props) {
			w.str(k);
			w.f32(v);
			w.bytes(zero36);
		}
		w.u32(1);
		w.str("txDiffuse");
		w.u32(0);
		w.str(m.diffuseTex);
	}
	const meshes = spec.meshes || [];
	w.u32(1);
	w.str(spec.rootName || "APEX_DECALS_ROOT");
	w.u32(meshes.length);
	w.u8(1);
	for (const f of [
		1,
		0,
		0,
		0,
		0,
		1,
		0,
		0,
		0,
		0,
		1,
		0,
		0,
		0,
		0,
		1
	]) w.f32(f);
	for (const mesh of meshes) {
		const vCount = mesh.positions.length / 3;
		if (vCount > 65535) throw new Error("KN5 mesh exceeds 65535 vertices: " + mesh.name);
		w.u32(2);
		w.str(mesh.name);
		w.u32(0);
		w.u8(1);
		w.u8(mesh.castShadow ? 1 : 0);
		w.u8(1);
		w.u8(mesh.transparent ? 1 : 0);
		w.u32(vCount);
		let minX = 1e400, minY = 1e400, minZ = 1e400;
		let maxX = -1e400, maxY = -1e400, maxZ = -1e400;
		for (let i = 0; i < vCount; i++) {
			const px = mesh.positions[i * 3], py = mesh.positions[i * 3 + 1], pz = mesh.positions[i * 3 + 2];
			if (px < minX) minX = px;
			if (px > maxX) maxX = px;
			if (py < minY) minY = py;
			if (py > maxY) maxY = py;
			if (pz < minZ) minZ = pz;
			if (pz > maxZ) maxZ = pz;
			w.f32(px);
			w.f32(py);
			w.f32(pz);
			w.f32(mesh.normals[i * 3]);
			w.f32(mesh.normals[i * 3 + 1]);
			w.f32(mesh.normals[i * 3 + 2]);
			w.f32(mesh.uvs[i * 2]);
			w.f32(mesh.uvs[i * 2 + 1]);
			w.f32(1);
			w.f32(0);
			w.f32(0);
		}
		w.u32(mesh.indices.length);
		for (let i = 0; i < mesh.indices.length; i++) w.u16(mesh.indices[i]);
		w.u32(mesh.matId);
		w.u32(0);
		const cx = vCount ? (minX + maxX) * .5 : 0;
		const cy = vCount ? (minY + maxY) * .5 : 0;
		const cz = vCount ? (minZ + maxZ) * .5 : 0;
		const dx = vCount ? (maxX - minX) * .5 : .1;
		const dy = vCount ? (maxY - minY) * .5 : .1;
		const dz = vCount ? (maxZ - minZ) * .5 : .1;
		const rad = Math.hypot(dx, dy, dz) || .1;
		w.f32(0);
		w.f32(0);
		w.f32(cx);
		w.f32(cy);
		w.f32(cz);
		w.f32(rad);
		w.u8(1);
	}
	return w.finish();
}
// src/renderer/src/assets/logos/motul.svg
var motul_default = "data:image/svg+xml,%3c?xml%20version='1.0'%20encoding='UTF-8'%20standalone='no'?%3e%3csvg%20xmlns:sketch='http://www.bohemiancoding.com/sketch/ns'%20xmlns='http://www.w3.org/2000/svg'%20height='44px'%20width='162px'%20version='1.1'%20xmlns:xlink='http://www.w3.org/1999/xlink'%20viewBox='0%200%20162%2044'%3e%3c!--%20Generator:%20Sketch%203.3.1%20(12002)%20-%20http://www.bohemiancoding.com/sketch%20--%3e%3ctitle%3elogo_motul_cmyk%3c/title%3e%3cdesc%3eCreated%20with%20Sketch.%3c/desc%3e%3crect%20width='162'%20fill='%23ED252F'%20height='44'/%3e%3cg%20id='Page-1'%20fill-rule='evenodd'%20sketch:type='MSPage'%20fill='none'%3e%3cg%20id='logo_motul_cmyk'%20fill='%23fff'%20sketch:type='MSLayerGroup'%3e%3cpath%20id='Fill-2'%20sketch:type='MSShapeGroup'%20d='m45.414%207.5568v29.04h-10.278l0.568-12.672-5.589%2012.672h-6.853l-1.957-12.859-3.316%2012.833h-10.548l8.622-29.014%2011.177-0.0002%201.739%2011.796%204.99-11.796%2011.445-0.0002'/%3e%3cpath%20id='Fill-3'%20sketch:type='MSShapeGroup'%20d='m102.97%2016.763l-4.615-0.186-2.366%2019.994h-11.182l2.544-19.954-4.248%200.146-7.134-9.2186h27.971l-0.97%209.2186'/%3e%3cpath%20id='Fill-4'%20sketch:type='MSShapeGroup'%20d='m117.24%207.5444l-2.08%2018.031c-0.07%201.089%200.44%202.178%201.42%202.642%201.01%200.373%202.27%200.222%203.06-0.527%200.7-0.594%200.95-1.398%201.14-2.241l2.49-17.905%2010.68%200.0004-2.31%2019.862c-0.5%202.833-1.83%205.511-4.39%207.317-3.69%202.64-8.62%203.043-13.39%202.393-3.79-0.686-8.11-3.115-9.35-6.91-0.53-1.367-0.44-3.013-0.44-4.507l2.21-18.155%2010.96%200.0004'/%3e%3cpath%20id='Fill-5'%20sketch:type='MSShapeGroup'%20d='m145.57%2027.394h8.78l-2.59%209.177h-18.7l3.89-29.027%2011.11%200.0004-2.49%2019.85'/%3e%3cpath%20id='Fill-6'%20sketch:type='MSShapeGroup'%20d='m72.368%208.6207l1.107%200.8406%206.536%208.2757c0.728%201.396%200.758%203.173%200.694%204.855-0.093%205.562-3.787%2010.757-8.938%2013.09-6.283%202.927-14.684%201.557-19.609-3.232-4.358-4.078-5.243-10.952-2.969-16.239%202.653-5.88%208.904-9.5526%2015.348-9.2689%202.779%200.0598%205.462%200.5267%207.831%201.6786zm-6.757%207.9643c-2.369-0.315-4.612%200.775-5.811%202.86-1.01%201.743-1.264%204.167-0.191%205.942%200.759%201.491%202.339%202.52%204.012%202.674%202.178%200.187%204.106-0.868%205.242-2.674%201.168-1.678%201.234-4.419%200.283-6.221-0.631-1.369-2.116-2.332-3.535-2.581z'/%3e%3c/g%3e%3c/g%3e%3c/svg%3e";
// src/renderer/src/assets/logos/castrol.svg
var castrol_default = "data:image/svg+xml,%3csvg%20xmlns='http://www.w3.org/2000/svg'%20width='158'%20height='40'%20viewBox='0%200%20456%20110'%3e%3cdefs%3e%3cclipPath%20id='a'%3e%3cpath%20d='M0%200h456v110H0z'/%3e%3c/clipPath%3e%3c/defs%3e%3cg%20clip-path='url(%23a)'%3e%3cpath%20d='M50.063%2047.38h57.946a52.54%2052.54%200%200%200-2.461-9.98H52.18c-4.241%200-5.937-1.592-5.3-5.202L52.583%202.13a54.674%2054.674%200%200%200-4.355.428l-8.453%2032.184c-2.334%209.022.638%2012.631%2010.282%2012.631z'%20fill='%23FFF'/%3e%3cpath%20d='M46.88%2063.098c-15.581%200-22.572-8.6-17.807-22.191l13.09-37.132a52.672%2052.672%200%200%200-4.734%201.483L21.01%2042.92c-7.735%2017.84%202.017%2030.151%2024.59%2030.151h59.823a53.002%2053.002%200%200%200%202.527-9.98H46.868z'%20fill='%23FFF'/%3e%3cpath%20d='M52.18%2037.4h53.368C98.28%2016.8%2078.675%202.04%2055.628%202.04c-1.023%200-2.034.03-3.038.09l-5.704%2030.068c-.637%203.61%201.059%205.201%205.3%205.201z'%20fill='%23009343'/%3e%3cpath%20d='M21.023%2042.925l16.418-37.66c-20.1%207.358-34.207%2026.493-34.73%2048.4-.277%2060.395%2081.45%2075.318%20102.729%2019.418H45.617c-22.578%200-32.324-12.318-24.588-30.152z'%20fill='%23009343'/%3e%3cpath%20d='M46.88%2063.098h61.08c.398-2.616.602-5.292.602-8.016a52.11%2052.11%200%200%200-.56-7.697H50.058c-9.644%200-12.61-3.61-10.282-12.631L48.228%202.57c-2.064.29-4.085.693-6.064%201.212l-13.091%2037.13c-4.771%2013.591%202.226%2022.192%2017.807%2022.192zM126.039%2060c0-22.065%2016.303-38.717%2038.009-38.717%2013.764%200%2024.67%208.064%2029.219%2020.685l-15.244%204.35c-2.328-6.786-8.05-10.607-15.455-10.607-12.598%200-21.706%209.656-21.706%2022.908%200%2010.397%206.672%2017.292%2017.47%2017.292%207.304%200%2013.873-3.924%2017.152-10.607l13.446%206.786c-6.353%2011.245-18.421%2018.454-32.084%2018.454-18.42%200-30.807-13.15-30.807-30.55zm66.073%205.942c0-17.182%2013.025-31.292%2028.799-31.292%207.41%200%2012.916%202.544%2016.519%207.745l2.756-6.256h11.538l-5.612%2053.036h-13.657l.74-6.256c-4.764%205.195-10.696%207.745-18.108%207.745-13.127%200-22.975-10.715-22.975-24.716zm43.303-5.195c0-7.745-5.402-13.048-13.343-13.048-9.211%200-16.201%207.316-16.201%2016.863%200%207.744%205.185%2013.048%2013.127%2013.048%209.318%200%2016.41-7.317%2016.41-16.863zm73.269%2010.607l2.328-22.064H301.8l1.378-13.15h9.21l1.168-10.716%2014.083-4.135-1.588%2014.85h11.966l-1.378%2013.15h-11.966l-2.328%2022.065c-.421%204.351%201.907%205.623%207.2%205.623%201.168%200%202.757-.109%204.236-.21l-1.377%2012.408c-2.647.32-4.975.422-7.093.422-13.765%200-17.892-6.045-16.622-18.243zm31.024%2017.816l5.613-53.037h11.539l1.48%206.256c4.127-4.881%2010.696-7.316%2016.832-7.316l-1.48%2014.21h-2.225c-7.52%200-14.403%204.353-15.353%2013.58l-2.756%2026.306h-13.656zm33.455-23.439c0-17.29%2013.765-31.08%2031.024-31.08%2014.613%200%2025.2%2010.716%2025.2%2024.926%200%2017.291-13.763%2031.081-31.023%2031.081-14.613%200-25.201-10.715-25.201-24.927zm42.455-4.984c0-7.533-5.084-12.729-12.814-12.729-9%200-15.882%207.106-15.882%2016.55%200%207.534%205.083%2012.728%2012.814%2012.728%209%200%2015.882-7.105%2015.882-16.549zm16.947%2028.423l6.672-63.746%2014.083-4.135-7.093%2067.886H432.57zM251.29%2076.025l13.874-4.665c1.799%204.563%205.084%206.895%209.95%206.895%204.868%200%207.412-1.802%207.412-4.346%200-7.636-25.092-4.133-25.092-20.575%200-10.818%209.318-18.666%2022.024-18.666%209%200%2015.774%205.305%2018.529%2014.743l-13.445%203.82c-1.06-4.243-3.387-6.364-6.991-6.364-3.604%200-6.034%202.013-6.034%204.563%200%207.533%2025.412%203.073%2025.412%2020.792%200%2010.927-9.422%2018.454-23.505%2018.454-11.117%200-18.637-4.984-22.127-14.64z'%20fill='%23F00023'/%3e%3c/g%3e%3c/svg%3e";
// src/renderer/src/assets/logos/pirelli.svg
var pirelli_default = "data:image/svg+xml,%3c?xml%20version='1.0'?%3e%3csvg%20xmlns='http://www.w3.org/2000/svg'%20width='189'%20height='41.667'%20viewBox='0%200%20189%2041.667'%3e%3cpolygon%20fill-rule='evenodd'%20clip-rule='evenodd'%20points='27.682,40.922%2039.181,40.922%2039.181,20.136%2027.682,20.136%2027.682,40.922%2027.682,40.922'/%3e%3cpolygon%20fill-rule='evenodd'%20clip-rule='evenodd'%20points='174.509,40.922%20186.009,40.922%20186.009,20.136%20174.509,20.136%20174.509,40.922%20174.509,40.922'/%3e%3cpath%20fill-rule='evenodd'%20clip-rule='evenodd'%20d='M180.879,1.166H1.167v39.662H21.07V15.913l159.809,0.004l0,0%20c4.073,0,7.375-3.302,7.375-7.375C188.254,4.468,184.952,1.166,180.879,1.166L180.879,1.166L180.879,1.166L180.879,1.166z%20M158.802,10.887H21.07V6.183l137.732,0.013l0,0c1.296,0,2.346,1.05,2.346,2.346S160.098,10.887,158.802,10.887L158.802,10.887%20L158.802,10.887L158.802,10.887z'/%3e%3cpath%20fill-rule='evenodd'%20clip-rule='evenodd'%20d='M75.222,33.461c2.349-1.064,3.835-3.43,3.835-6.176%20c0-3.742-2.943-7.15-7.956-7.15l0,0H47.44v20.787h11.499v-6.708h3.759l3.465,6.708h12.899L75.222,33.461L75.222,33.461%20L75.222,33.461z%20M65.5,29.18h-6.561v-4.4l6.561,0.021l0,0c1.209,0,2.189,0.98,2.189,2.189S66.708,29.18,65.5,29.18L65.5,29.18%20L65.5,29.18L65.5,29.18z'/%3e%3cpolygon%20fill-rule='evenodd'%20clip-rule='evenodd'%20points='86.274,40.922%20111.632,40.922%20111.632,36.279%2097.773,36.279%2097.773,33.219%20111.632,33.219%20111.632,28.208%2097.773,28.208%2097.773,25.148%20111.632,25.148%20111.632,20.136%2086.274,20.136%2086.274,40.922%2086.274,40.922'/%3e%3cpolygon%20fill-rule='evenodd'%20clip-rule='evenodd'%20points='130.97,20.136%20119.471,20.136%20119.471,40.922%20142.616,40.922%20142.616,36.279%20130.97,36.279%20130.97,20.136%20130.97,20.136'/%3e%3cpolygon%20fill-rule='evenodd'%20clip-rule='evenodd'%20points='158.071,20.136%20146.572,20.136%20146.572,40.922%20169.718,40.922%20169.718,36.279%20158.071,36.279%20158.071,20.136%20158.071,20.136'/%3e%3c/svg%3e";
// src/renderer/src/assets/logos/mobil1.svg
var mobil1_default = "data:image/svg+xml,%3c?xml%20version='1.0'%20encoding='utf-8'?%3e%3c!--%20Generator:%20Adobe%20Illustrator%2012.0.0,%20SVG%20Export%20Plug-In%20.%20SVG%20Version:%206.00%20Build%2051448)%20--%3e%3c!DOCTYPE%20svg%20PUBLIC%20'-//W3C//DTD%20SVG%201.1//EN'%20'http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd'%20[%20%3c!ENTITY%20ns_svg%20'http://www.w3.org/2000/svg'%3e%3c!ENTITY%20ns_xlink%20'http://www.w3.org/1999/xlink'%3e%20]%3e%3csvg%20version='1.1'%20id='Layer_1'%20xmlns='&ns_svg;'%20xmlns:xlink='&ns_xlink;'%20width='300'%20height='91.506'%20viewBox='0%200%20300%2091.506'%20overflow='visible'%20enable-background='new%200%200%20300%2091.506'%20xml:space='preserve'%3e%3cg%3e%3cpath%20fill='%23ED1B2D'%20d='M97.526,56.782c0-19.18,15.554-34.74,34.725-34.74c19.181,0,34.733,15.56,34.733,34.74%20c0,19.194-15.553,34.724-34.733,34.724C113.08,91.506,97.526,75.977,97.526,56.782%20M132.223,72.725%20c8.793,0,15.912-7.127,15.912-15.928c0-8.793-7.119-15.928-15.912-15.928c-8.807,0-15.913,7.135-15.913,15.928%20C116.31,65.598,123.416,72.725,132.223,72.725z'/%3e%3cpath%20fill='%23006BB6'%20d='M0,0h29.038L45.45,55.006h0.234L62.361,0h28.245v89.593H71.931v-63.36h-0.248l-17.911,63.36H36.612%20l-17.675-63.36h-0.249v63.36H0V0%20M252.305,17.66h18.674V0h-18.674V17.66z%20M252.305,89.593h18.674V23.958h-18.674V89.593z%20M281.327,89.593H300V0h-18.673V89.593z%20M174.816,89.593h18.666v-5.814c4.8,5.306,10.855,7.333,17.924,7.333%20c18.806,0,33.074-15.766,33.074-34.205c0-18.409-14.145-34.446-33.074-34.446c-6.812,0-12.734,2.136-17.924,6.568V0h-18.666V89.593%20M193.71,56.797c0-8.793,7.111-15.928,15.912-15.928s15.921,7.135,15.921,15.928c0,8.801-7.12,15.928-15.921,15.928%20S193.71,65.598,193.71,56.797z'/%3e%3c/g%3e%3c/svg%3e";
// src/renderer/src/assets/logos/bosch.svg
var bosch_default = "data:image/svg+xml,%3csvg%20id='Ebene_1'%20data-name='Ebene%201'%20xmlns='http://www.w3.org/2000/svg'%20width='433'%20height='97'%20viewBox='0%200%20433%2097'%3e%3cg%3e%3cg%20id='logotype'%3e%3cpath%20id='logotype-b-47'%20d='M185.2,46.88a13.77,13.77,0,0,0,8.8-13c0-11.7-8.3-17.5-19.7-17.5H144.4V80h32.5c10,0,19.8-7,19.8-17.7C196.7,49.58,185.2,47,185.2,46.88ZM160,29.58h11.6a5.66,5.66,0,0,1,6,5.31q0,.34,0,.69a5.93,5.93,0,0,1-6,5.81H159.9Zm11.7,37.1H160.1V54.18h11.3c5.7,0,8.4,2.5,8.4,6.2C179.8,65,176.4,66.68,171.7,66.68Z'%20style='fill:%20%23ed0007;fill-rule:%20evenodd'/%3e%3cpath%20id='logotype-o-47'%20d='M231.1,14.78c-18.4,0-29.2,14.7-29.2,33.3s10.8,33.3,29.2,33.3,29.2-14.6,29.2-33.3S249.6,14.78,231.1,14.78Zm0,51.4c-9,0-13.5-8.1-13.5-18.1s4.5-18,13.5-18,13.6,8.1,13.6,18C244.7,58.18,240.1,66.18,231.1,66.18Z'%20style='fill:%20%23ed0007;fill-rule:%20evenodd'/%3e%3cpath%20id='logotype-s-47'%20d='M294.2,41.38l-2.2-.5c-5.4-1.1-9.7-2.5-9.7-6.4,0-4.2,4.1-5.9,7.7-5.9a17.86,17.86,0,0,1,13,5.9l9.9-9.8c-4.5-5.1-11.8-10-23.2-10-13.4,0-23.6,7.5-23.6,20,0,11.4,8.2,17,18.2,19.1l2.2.5c8.3,1.7,11.4,3,11.4,7,0,3.8-3.4,6.3-8.6,6.3-6.2,0-11.8-2.7-16.1-8.2l-10.1,10c5.6,6.7,12.7,11.9,26.4,11.9,11.9,0,24.6-6.8,24.6-20.7C314.3,46.08,303.3,43.28,294.2,41.38Z'%20style='fill:%20%23ed0007;fill-rule:%20evenodd'/%3e%3cpath%20id='logotype-c-47'%20d='M349.7,66.18c-7,0-14.3-5.8-14.3-18.5,0-11.3,6.8-17.6,13.9-17.6,5.6,0,8.9,2.6,11.5,7.1l12.8-8.5c-6.4-9.7-14-13.8-24.5-13.8-19.2,0-29.6,14.9-29.6,32.9,0,18.9,11.5,33.7,29.4,33.7,12.6,0,18.6-4.4,25.1-13.8L361.1,59C358.5,63.18,355.7,66.18,349.7,66.18Z'%20style='fill:%20%23ed0007;fill-rule:%20evenodd'/%3e%3cpolygon%20id='logotype-h-47'%20points='416.3%2016.38%20416.3%2039.78%20397%2039.78%20397%2016.38%20380.3%2016.38%20380.3%2079.98%20397%2079.98%20397%2054.88%20416.3%2054.88%20416.3%2079.98%20433%2079.98%20433%2016.38%20416.3%2016.38'%20style='fill:%20%23ed0007;fill-rule:%20evenodd'/%3e%3c/g%3e%3cg%20id='symbol'%3e%3cpath%20d='M48.2.18a48.2,48.2,0,1,0,48.2,48.2A48.2,48.2,0,0,0,48.2.18Zm0,91.9a43.7,43.7,0,1,1,43.7-43.7,43.71,43.71,0,0,1-43.7,43.7Z'/%3e%3cpath%20d='M68.1,18.28H64.8v16.5H31.7V18.28H28.3a36.06,36.06,0,0,0,0,60.2h3.4V62H64.8v16.5h3.3a36.05,36.05,0,0,0,0-60.2ZM27.1,72A31.59,31.59,0,0,1,24.47,27.4a32.51,32.51,0,0,1,2.63-2.62Zm37.7-14.6H31.7V39.28H64.8Zm4.5,14.5v-10h0V34.78h0v-10a31.65,31.65,0,0,1,2.39,44.71A33.68,33.68,0,0,1,69.3,71.88Z'/%3e%3c/g%3e%3c/g%3e%3c/svg%3e";
// src/renderer/src/assets/logos/redbull.svg
var redbull_default = "data:image/svg+xml,%3c?xml%20version='1.0'%20encoding='UTF-8'%20standalone='no'?%3e%3c!DOCTYPE%20svg%20PUBLIC%20'-//W3C//DTD%20SVG%201.1//EN'%20'http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd'%3e%3csvg%20width='607'%20height='147'%20viewBox='0%200%20607%20147'%20version='1.1'%20xmlns='http://www.w3.org/2000/svg'%20xmlns:xlink='http://www.w3.org/1999/xlink'%20xml:space='preserve'%20xmlns:serif='http://www.serif.com/'%20style='fill-rule:evenodd;clip-rule:evenodd;stroke-linejoin:round;stroke-miterlimit:2;'%3e%3cg%20id='アートボード1'%20transform='matrix(0.900641,0,0,0.705882,9.02455,29.4037)'%3e%3crect%20x='-10.02'%20y='-41.655'%20width='673.069'%20height='207.817'%20style='fill:none;'/%3e%3cg%20transform='matrix(4.62633,0,0,5.90278,-6.58925,-73.8393)'%3e%3cpath%20d='M117.383,20.086L117.383,31.59C117.09,36.149%20110.387,36.149%20110.094,31.59L110.094,20.086L103.754,20.086L103.754,32.836C103.754,37.142%20108.219,40.633%20113.715,40.633C119.211,40.633%20123.676,37.142%20123.676,32.836L123.676,20.086L117.383,20.086ZM138,6.412L138,39.892L144.375,39.892L144.375,6.412L138,6.412ZM127.176,39.892L133.551,39.892L133.551,6.412L127.176,6.412L127.176,39.892ZM95.953,22.477C97.719,20.892%2098.737,18.638%2098.766,16.267C98.762,14.129%2097.938,12.076%2096.464,10.528C94.964,8.856%2092.25,7.918%2088.612,7.918L77.707,7.918L77.707,39.892L91.793,39.892C97.184,39.809%20101.543,35.731%20101.543,30.735C101.535,27.099%20100.254,24.5%2095.953,22.477ZM90.612,34.322L84.512,34.322L84.512,13.431L88.762,13.431C90.671,13.52%2092.171,15.106%2092.151,17.017C92.151,18.888%2090.632,20.403%2088.762,20.399L86.55,20.399L86.55,26.145L90.612,26.145C96.085,26.145%2096.085,34.349%2090.612,34.349L90.612,34.322ZM21.487,17.384C21.464,14.86%2020.438,12.447%2018.632,10.677C16.832,8.908%2014.397,7.927%2011.871,7.951L0.203,7.951L0.203,39.892L6.987,39.892L6.987,13.431L10.5,13.431C12.882,13.349%2014.871,15.235%2014.91,17.619C14.805,20.004%2012.8,21.869%2010.41,21.793L8.835,21.793L8.835,29.438L15.585,39.892L23.535,39.892L14.16,26.552C18.43,25.559%2021.46,21.767%2021.487,17.384ZM33.352,19.259C27.565,19.415%2022.957,24.149%2022.957,29.934C22.957,35.724%2027.565,40.457%2033.352,40.615C37.8,40.615%2041.266,38.602%2043.059,35.455L37.875,33.059C37.125,34.576%2035.565,35.52%2033.878,35.481C31.569,35.582%2029.621,33.787%2029.535,31.477L29.535,31.258L43.589,31.258C43.632,30.832%2043.651,30.408%2043.647,29.977C43.746,23.047%2039.18,19.259%2033.352,19.259ZM29.512,27.622C29.414,25.403%2031.188,23.552%2033.41,23.552C35.628,23.552%2037.401,25.403%2037.305,27.622L29.512,27.622ZM69,39.892L69,6.412L62.617,6.412L62.617,22.258C60.921,20.547%2058.612,19.58%2056.203,19.567C50.953,19.567%2046.664,24.24%2046.664,30C46.664,35.758%2050.94,40.477%2056.203,40.477C58.637,40.457%2060.957,39.457%2062.647,37.711L62.647,39.961L69,39.892ZM58.012,35C55.434,35%2053.332,32.707%2053.332,29.879C53.332,27.052%2055.434,24.727%2058.012,24.727C60.594,24.727%2062.699,27.024%2062.699,29.856C62.699,32.692%2060.602,35%2058.012,35Z'%20style='fill:rgb(210,0,60);fill-rule:nonzero;'/%3e%3c/g%3e%3c/g%3e%3c/svg%3e";
// src/renderer/src/assets/logos/rolex.svg
var rolex_default = "data:image/svg+xml,%3c?xml%20version='1.0'%20encoding='UTF-8'%20standalone='no'?%3e%3csvg%20viewBox='0%200%20101.5%2018.4'%20aria-hidden='true'%20alt=''%20height='18.4'%20width='101.5'%20version='1.1'%20id='svg16'%20sodipodi:docname='Rolex%20wordmark%20logo.svg'%20inkscape:version='1.1%20(c68e22c387,%202021-05-23)'%20xmlns:inkscape='http://www.inkscape.org/namespaces/inkscape'%20xmlns:sodipodi='http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd'%20xmlns='http://www.w3.org/2000/svg'%20xmlns:svg='http://www.w3.org/2000/svg'%3e%3cdefs%20id='defs20'%20/%3e%3csodipodi:namedview%20id='namedview18'%20pagecolor='%23ffffff'%20bordercolor='%23666666'%20borderopacity='1.0'%20inkscape:pageshadow='2'%20inkscape:pageopacity='0.0'%20inkscape:pagecheckerboard='0'%20showgrid='false'%20fit-margin-top='0'%20fit-margin-left='0'%20fit-margin-right='0'%20fit-margin-bottom='0'%20inkscape:zoom='12.15534'%20inkscape:cx='50.636182'%20inkscape:cy='-9.1729233'%20inkscape:window-width='1920'%20inkscape:window-height='1001'%20inkscape:window-x='-9'%20inkscape:window-y='-9'%20inkscape:window-maximized='1'%20inkscape:current-layer='svg16'%20/%3e%3cg%20fill='%23006039'%20id='g14'%20transform='translate(-0.9,-38.7)'%3e%3cpath%20d='M%2019.6,55.2%2018.5,51.9%20C%2018,50.4%2017.6,49.8%2016.8,49%20c%20-0.5,-0.5%20-1.3,-0.7%20-1.9,-0.9%202.1,-0.3%203.7,-2.2%203.7,-4.4%200,-2.4%20-2,-4.4%20-4.4,-4.4%200,0%20-0.1,0%20-0.1,0%20v%200%20H%207.4%203.4%201%20v%201.3%20H%203.4%20V%2055.2%20H%200.9%20v%201.3%20h%206.4%20v%200%20H%209.8%20V%2055.2%20H%207.4%20v%20-7%20h%201.9%20c%200.1,0%200.1,0%200.2,0%20h%200.4%20c%200.6,0%201.1,0.1%201.6,0.2%200.4,0.1%200.9,0.3%201.2,0.5%200.4,0.3%200.9,0.7%201.3,1.3%200.1,0.2%200.2,0.4%200.3,0.5%200.7,1.4%201.2,3.3%201.7,5.7%20h%203%20v%200%20h%202.7%20v%20-1.3%20z%20m%20-8,-8.3%20H%207.4%20v%20-6.3%20h%204.2%20c%201.8,0.1%203.2,1.3%203.2,3.1%200,1.8%20-1.4,3.1%20-3.2,3.2%20z'%20fill='%23006039'%20id='path4'%20/%3e%3cpath%20d='m%2031.9,38.7%20c%20-5.2,0%20-9.3,4.2%20-9.3,9.2%200,5%204.2,9.2%209.3,9.2%205.2,0%209.3,-4.2%209.3,-9.2%200,-5%20-4.1,-9.2%20-9.3,-9.2%20z%20m%203.9,14.5%20c%20-0.3,0.4%20-0.7,0.8%20-1.1,1.1%20-0.7,0.5%20-1.5,0.9%20-2.3,0.9%20-0.2,0%20-0.3,0%20-0.5,0%20-0.2,0%20-0.3,0%20-0.5,0%20-0.8,0%20-1.6,-0.4%20-2.3,-0.9%20C%2028.7,54%2028.3,53.6%2028,53.2%2027,51.9%2026.4,50%2026.4,47.9%20c%200,-2%200.5,-3.7%201.4,-5.1%200.5,-0.9%201.2,-1.6%202.2,-2%200,0%200,0%200,0%200,0%200.1,0%200.1,-0.1%200.1,-0.1%200.2,-0.1%200.4,-0.1%200.4,-0.1%200.9,-0.2%201.3,-0.2%200.5,0%200.9,0.1%201.3,0.2%200.1,0%200.3,0.1%200.4,0.1%200,0%200.1,0%200.1,0.1%200,0%200,0%200,0%200.9,0.4%201.7,1.1%202.2,2%200.9,1.3%201.4,3.1%201.4,5.1%200.2,2.1%20-0.4,4%20-1.4,5.3%20z'%20fill='%23006039'%20id='path6'%20/%3e%3cpath%20d='m%2059.7,49.8%20h%20-1.3%20v%202.6%20c%200,1.6%20-1.3,2.8%20-2.9,2.8%200,0%200,0%200,0%20v%200%20H%2051.5%2050%20V%2040.6%20h%202.5%20V%2039.3%20H%2050%20v%200%20h%20-0.3%20-6.2%20v%201.3%20H%2046%20v%2014.6%20h%20-2.5%20v%201.3%20h%2014.9%201.1%200.1%200.1%20v%200%200%20-4.2%200%20z'%20fill='%23006039'%20id='path8'%20/%3e%3cpath%20d='m%2079.5,39.4%20v%200%20h%20-0.1%20-4%20-12.9%20v%201.3%20H%2065%20v%2014.6%20h%20-2.5%20v%201.3%200%20h%2012.9%202.9%201.1%200.1%20v%200%20h%200.1%20v%20-4.2%20-1.9%20h%20-1.3%20v%202%200%20c%200,1.6%20-1.3,2.8%20-2.9,2.8%200,0%200,0%200,0%20v%200%20h%20-4.6%20v%200%20H%2069%2068.9%20v%20-7%20-0.3%20h%201.3%20c%200,0%200,0%200,0%20H%2071%20v%200%20c%201.2,0%202.1,1%202.1,2.1%200,0%200,0%200,0%20v%200%200.7%200%200.3%20h%201.2%20v%20-0.1%20-3%200%20-1.1%200%20-2.9%20-0.1%20h%20-1.2%20v%200.8%200%20c%200,0%200,0%200,0%200,1.2%20-0.9,2%20-2.1,2%20v%200%20h%20-0.8%20-0.8%20-0.5%20v%20-6.2%20h%200.1%203.7%20c%200,0%200,0%200.1,0%20h%202.6%20c%201.6,0%202.8,1.3%202.9,2.8%20v%200%201.8%20h%201.3%20v%20-1.7%20z'%20fill='%23006039'%20id='path10'%20/%3e%3cpath%20d='m%20101.8,55.3%20c%20-1.2,0%20-1.5,-0.4%20-2.5,-1.5%20l%20-5.7,-7.1%203.8,-4.5%20v%200%20c%201,-1.2%201.3,-1.6%202.6,-1.6%20h%200.8%200.2%20V%2039.3%20H%20100.8%2097%2096.8%2094.1%2094%20v%201.3%20h%200.2%201.4%20v%200%20c%200,0%200,0%200,0%200.3,0%200.6,0.3%200.6,0.6%200,0.1%200,0.2%20-0.1,0.3%20l%20-3.3,4%20-2.8,-3.2%20-0.5,-0.7%20c%20-0.1,-0.1%20-0.1,-0.2%20-0.1,-0.4%200,-0.3%200.3,-0.6%200.6,-0.6%20h%201.5%20v%20-1.3%20h%20-2.7%20-3.9%20-2.1%20v%201.3%20h%200.4%20c%201.1,0.1%201.4,0.4%202.3,1.4%20l%205,6.3%20-4.5,5.4%20v%200%20c%20-1,1.2%20-1.3,1.6%20-2.6,1.6%20h%20-0.8%20-0.3%20v%201.3%20h%200.3%204.3%200.3%202.3%200.3%20v%20-1.3%20h%20-0.3%20-1.6%20v%200%20c%200,0%200,0%200,0%20-0.3,0%20-0.6,-0.3%20-0.6,-0.6%200,-0.1%200.1,-0.3%200.1,-0.4%20l%204,-4.8%203.3,4.2%200.5,0.6%20c%200.1,0.1%200.1,0.2%200.1,0.4%200,0.3%20-0.3,0.6%20-0.6,0.6%200,0%200,0%200,0%20v%200%20h%20-1.6%20v%201.3%200%200%20h%209.3%20v%20-1.3%20z'%20fill='%23006039'%20id='path12'%20/%3e%3c/g%3e%3c/svg%3e";
// src/renderer/src/components/showroom/decals.js
var DECALS = [
	{
		id: "rw-halfords",
		name: "Halfords",
		src: halfords_default
	},
	{
		id: "rw-demon",
		name: "Demon Tweeks",
		src: demon_default
	},
	{
		id: "rw-motul",
		name: "Motul",
		src: motul_default
	},
	{
		id: "rw-castrol",
		name: "Castrol",
		src: castrol_default
	},
	{
		id: "rw-pirelli",
		name: "Pirelli",
		src: pirelli_default
	},
	{
		id: "rw-brembo",
		name: "Brembo",
		src: brembo_default
	},
	{
		id: "rw-sparco",
		name: "Sparco",
		src: sparco_default
	},
	{
		id: "rw-mobil1",
		name: "Mobil 1",
		src: mobil1_default
	},
	{
		id: "rw-bosch",
		name: "Bosch",
		src: bosch_default
	},
	{
		id: "rw-shell",
		name: "Shell",
		src: shell_default
	},
	{
		id: "rw-redbull",
		name: "Red Bull",
		src: redbull_default
	},
	{
		id: "rw-michelin",
		name: "Michelin",
		src: michelin_default
	},
	{
		id: "rw-rolex",
		name: "Rolex",
		src: rolex_default
	},
	{
		id: "rw-monster",
		name: "Monster Energy",
		src: monster_default
	},
	{
		id: "rw-bbs",
		name: "BBS",
		src: bbs_default$1
	},
	{
		id: "rw-recaro",
		name: "Recaro",
		src: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyODAgNzIiPjx0ZXh0IHg9IjE0MCIgeT0iNTIiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJBcmlhbCBCbGFjayxJbXBhY3Qsc2Fucy1zZXJpZiIgZm9udC13ZWlnaHQ9IjkwMCIgZm9udC1zdHlsZT0iaXRhbGljIiBmb250LXNpemU9IjQ2IiBsZXR0ZXItc3BhY2luZz0iNCIgZmlsbD0iI2ZmZmZmZiIgc3Ryb2tlPSIjMTExIiBzdHJva2Utd2lkdGg9IjIiPlJFQ0FSTzwvdGV4dD48cmVjdCB4PSIyNCIgeT0iNTgiIHdpZHRoPSIyMzIiIGhlaWdodD0iNiIgcng9IjIiIGZpbGw9IiNlMTFkMmEiLz48L3N2Zz4="
	},
	{
		id: "rw-omp",
		name: "OMP",
		src: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMjAgOTAiPjxyZWN0IHg9IjgiIHk9IjgiIHdpZHRoPSIyMDQiIGhlaWdodD0iNzQiIHJ4PSIxMCIgZmlsbD0iI2Q5MWUyYSIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjQiLz48dGV4dCB4PSIxMTAiIHk9IjYyIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmb250LWZhbWlseT0iQXJpYWwgQmxhY2ssSW1wYWN0LHNhbnMtc2VyaWYiIGZvbnQtd2VpZ2h0PSI5MDAiIGZvbnQtc3R5bGU9Iml0YWxpYyIgZm9udC1zaXplPSI1MiIgbGV0dGVyLXNwYWNpbmc9IjQiIGZpbGw9IiNmZmZmZmYiPk9NUDwvdGV4dD48L3N2Zz4="
	},
	{
		id: "rw-bilstein",
		name: "Bilstein",
		src: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyODAgNzgiPjxyZWN0IHg9IjQiIHk9IjYiIHdpZHRoPSIyNzIiIGhlaWdodD0iNjYiIHJ4PSI4IiBmaWxsPSIjZmZkNDAwIiBzdHJva2U9IiMwMDNkOGYiIHN0cm9rZS13aWR0aD0iNSIvPjx0ZXh0IHg9IjE0MCIgeT0iNTMiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJBcmlhbCBCbGFjayxJbXBhY3Qsc2Fucy1zZXJpZiIgZm9udC13ZWlnaHQ9IjkwMCIgZm9udC1zdHlsZT0iaXRhbGljIiBmb250LXNpemU9IjQwIiBsZXR0ZXItc3BhY2luZz0iMiIgZmlsbD0iIzAwM2Q4ZiI+QklMU1RFSU48L3RleHQ+PC9zdmc+"
	},
	{
		id: "rw-akrapovic",
		name: "Akrapovič",
		src: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMDAgODAiPjx0ZXh0IHg9IjE1MCIgeT0iNTIiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJBcmlhbCBCbGFjayxJbXBhY3Qsc2Fucy1zZXJpZiIgZm9udC13ZWlnaHQ9IjkwMCIgZm9udC1zdHlsZT0iaXRhbGljIiBmb250LXNpemU9IjM4IiBsZXR0ZXItc3BhY2luZz0iMiIgZmlsbD0iI2ZmZmZmZiIgc3Ryb2tlPSIjMTExIiBzdHJva2Utd2lkdGg9IjIiPkFLUkFQT1ZJxIw8L3RleHQ+PHBvbHlnb24gcG9pbnRzPSIyMiw2MCAyNzgsNjAgMjY4LDY4IDEyLDY4IiBmaWxsPSIjZTExZDJhIi8+PC9zdmc+"
	},
	{
		id: "rw-gulf",
		name: "Gulf",
		src: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNDAgMTQwIj48Y2lyY2xlIGN4PSI3MCIgY3k9IjcwIiByPSI2NCIgZmlsbD0iI2ZmNmIwMCIgc3Ryb2tlPSIjMDAyYjZiIiBzdHJva2Utd2lkdGg9IjYiLz48cGF0aCBkPSJNMTIsNzAgQTU4LDU4IDAgMCwxIDEyOCw3MCBaIiBmaWxsPSIjNmNjNWU5Ii8+PHRleHQgeD0iNzAiIHk9Ijg4IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmb250LWZhbWlseT0iQXJpYWwgQmxhY2ssSW1wYWN0LHNhbnMtc2VyaWYiIGZvbnQtd2VpZ2h0PSI5MDAiIGZvbnQtc2l6ZT0iNDYiIGZpbGw9IiMwMDJiNmIiPkd1bGY8L3RleHQ+PC9zdmc+"
	},
	{
		id: "rw-martini",
		name: "Martini Racing",
		src: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyODAgOTYiPjxyZWN0IHg9IjEwIiB5PSIxNCIgd2lkdGg9IjI2MCIgaGVpZ2h0PSIxMCIgZmlsbD0iIzAwMmI2YiIvPjxyZWN0IHg9IjEwIiB5PSIyNiIgd2lkdGg9IjI2MCIgaGVpZ2h0PSI4IiBmaWxsPSIjMzhiZGY4Ii8+PHJlY3QgeD0iMTAiIHk9IjM2IiB3aWR0aD0iMjYwIiBoZWlnaHQ9IjEyIiBmaWxsPSIjZTExZDJhIi8+PHJlY3QgeD0iNTIiIHk9IjIwIiB3aWR0aD0iMTc2IiBoZWlnaHQ9IjQ0IiByeD0iMjIiIGZpbGw9IiMwMDJiNmIiIHN0cm9rZT0iI2ZmZmZmZiIgc3Ryb2tlLXdpZHRoPSIzIi8+PHRleHQgeD0iMTQwIiB5PSI0OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZm9udC1mYW1pbHk9IkFyaWFsIEJsYWNrLHNhbnMtc2VyaWYiIGZvbnQtd2VpZ2h0PSI5MDAiIGZvbnQtc2l6ZT0iMjQiIGxldHRlci1zcGFjaW5nPSIzIiBmaWxsPSIjZmZmZmZmIj5NQVJUSU5JPC90ZXh0Pjx0ZXh0IHg9IjE0MCIgeT0iODIiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJBcmlhbCBCbGFjayxzYW5zLXNlcmlmIiBmb250LXdlaWdodD0iOTAwIiBmb250LXNpemU9IjE4IiBsZXR0ZXItc3BhY2luZz0iNiIgZmlsbD0iI2ZmZmZmZiIgc3Ryb2tlPSIjMTExIiBzdHJva2Utd2lkdGg9IjEiPlJBQ0lORzwvdGV4dD48L3N2Zz4="
	},
	{
		id: "rw-falken",
		name: "Falken",
		src: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyODAgNzYiPjxwb2x5Z29uIHBvaW50cz0iMTgsMTIgMjcyLDEyIDI2MCw2NCA2LDY0IiBmaWxsPSIjMDA3N2I2IiBzdHJva2U9IiMwMGQ0YWEiIHN0cm9rZS13aWR0aD0iNCIvPjx0ZXh0IHg9IjE0MCIgeT0iNTEiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJBcmlhbCBCbGFjayxJbXBhY3Qsc2Fucy1zZXJpZiIgZm9udC13ZWlnaHQ9IjkwMCIgZm9udC1zdHlsZT0iaXRhbGljIiBmb250LXNpemU9IjQyIiBsZXR0ZXItc3BhY2luZz0iMyIgZmlsbD0iI2ZmZmZmZiI+RkFMS0VOPC90ZXh0Pjwvc3ZnPg=="
	},
	{
		id: "rw-toyo",
		name: "Toyo Tires",
		src: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyOTAgODAiPjx0ZXh0IHg9IjE0NSIgeT0iNDYiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJBcmlhbCBCbGFjayxJbXBhY3Qsc2Fucy1zZXJpZiIgZm9udC13ZWlnaHQ9IjkwMCIgZm9udC1zdHlsZT0iaXRhbGljIiBmb250LXNpemU9IjQ0IiBsZXR0ZXItc3BhY2luZz0iMyIgZmlsbD0iIzAwNzJjZSIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjIiPlRPWU8gVElSRVM8L3RleHQ+PHJlY3QgeD0iMjgiIHk9IjU0IiB3aWR0aD0iMjM0IiBoZWlnaHQ9IjgiIHJ4PSIzIiBmaWxsPSIjZTExZDJhIi8+PC9zdmc+"
	},
	{
		id: "rw-hks",
		name: "HKS",
		src: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNjAgODgiPjxwb2x5Z29uIHBvaW50cz0iMTIsMTIgOTYsMTIgODQsNzYgMCw3NiIgZmlsbD0iIzdjM2FlZCIvPjxwb2x5Z29uIHBvaW50cz0iOTQsMTIgMTc4LDEyIDE2Niw3NiA4Miw3NiIgZmlsbD0iI2UxMWQyYSIvPjxwb2x5Z29uIHBvaW50cz0iMTc2LDEyIDI1NiwxMiAyNDQsNzYgMTY0LDc2IiBmaWxsPSIjMDZiNmQ0Ii8+PHRleHQgeD0iMTMwIiB5PSI2MSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZm9udC1mYW1pbHk9IkFyaWFsIEJsYWNrLEltcGFjdCxzYW5zLXNlcmlmIiBmb250LXdlaWdodD0iOTAwIiBmb250LXN0eWxlPSJpdGFsaWMiIGZvbnQtc2l6ZT0iNTIiIGxldHRlci1zcGFjaW5nPSI2IiBmaWxsPSIjZmZmZmZmIiBzdHJva2U9IiMxMTEiIHN0cm9rZS13aWR0aD0iMiI+SEtTPC90ZXh0Pjwvc3ZnPg=="
	},
	{
		id: "rw-ohlins",
		name: "Öhlins",
		src: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNzAgNzgiPjxyZWN0IHg9IjYiIHk9IjgiIHdpZHRoPSIyNTgiIGhlaWdodD0iNjIiIHJ4PSI4IiBmaWxsPSIjMDAzZDhmIiBzdHJva2U9IiNmZmQ0MDAiIHN0cm9rZS13aWR0aD0iNCIvPjx0ZXh0IHg9IjEzNSIgeT0iNTMiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJBcmlhbCBCbGFjayxJbXBhY3Qsc2Fucy1zZXJpZiIgZm9udC13ZWlnaHQ9IjkwMCIgZm9udC1zdHlsZT0iaXRhbGljIiBmb250LXNpemU9IjQyIiBsZXR0ZXItc3BhY2luZz0iMyIgZmlsbD0iI2ZmZDQwMCI+w5ZITElOUzwvdGV4dD48L3N2Zz4="
	},
	{
		id: "rw-dunlop",
		name: "Dunlop",
		src: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyODAgNzgiPjxyZWN0IHg9IjYiIHk9IjgiIHdpZHRoPSIyNjgiIGhlaWdodD0iNjIiIHJ4PSI4IiBmaWxsPSIjMTExMzE3IiBzdHJva2U9IiNmZmQ0MDAiIHN0cm9rZS13aWR0aD0iNCIvPjxwb2x5Z29uIHBvaW50cz0iMTgsMjAgNTYsMjAgNDQsNTggMTgsNTgiIGZpbGw9IiNlMTFkMmEiLz48dGV4dCB4PSIxNjAiIHk9IjUzIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmb250LWZhbWlseT0iQXJpYWwgQmxhY2ssSW1wYWN0LHNhbnMtc2VyaWYiIGZvbnQtd2VpZ2h0PSI5MDAiIGZvbnQtc3R5bGU9Iml0YWxpYyIgZm9udC1zaXplPSI0MCIgbGV0dGVyLXNwYWNpbmc9IjIiIGZpbGw9IiNmZmQ0MDAiPkRVTkxPUDwvdGV4dD48L3N2Zz4="
	},
	{
		id: "rw-goodyear",
		name: "Goodyear",
		src: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyOTAgNzYiPjxyZWN0IHg9IjQiIHk9IjYiIHdpZHRoPSIyODIiIGhlaWdodD0iNjQiIHJ4PSI4IiBmaWxsPSIjMDAzNTk0IiBzdHJva2U9IiNmZmQ0MDAiIHN0cm9rZS13aWR0aD0iNCIvPjx0ZXh0IHg9IjE0NSIgeT0iNTIiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJBcmlhbCBCbGFjayxJbXBhY3Qsc2Fucy1zZXJpZiIgZm9udC13ZWlnaHQ9IjkwMCIgZm9udC1zdHlsZT0iaXRhbGljIiBmb250LXNpemU9IjM4IiBsZXR0ZXItc3BhY2luZz0iMiIgZmlsbD0iI2ZmZDQwMCI+R09PRFlFQVI8L3RleHQ+PC9zdmc+"
	},
	{
		id: "rw-alpinestars",
		name: "Alpinestars",
		src: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMDAgODQiPjxwb2x5Z29uIHBvaW50cz0iMzYsMTIgNDMsMzIgNjQsMzIgNDcsNDQgNTMsNjQgMzYsNTIgMTksNjQgMjUsNDQgOCwzMiAyOSwzMiIgZmlsbD0iI2UxMWQyYSIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjIiLz48dGV4dCB4PSIxODAiIHk9IjU0IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmb250LWZhbWlseT0iQXJpYWwgQmxhY2ssSW1wYWN0LHNhbnMtc2VyaWYiIGZvbnQtd2VpZ2h0PSI5MDAiIGZvbnQtc3R5bGU9Iml0YWxpYyIgZm9udC1zaXplPSIzMiIgbGV0dGVyLXNwYWNpbmc9IjEiIGZpbGw9IiNmZmZmZmYiIHN0cm9rZT0iIzExMSIgc3Ryb2tlLXdpZHRoPSIyIj5BTFBJTkVTVEFSUzwvdGV4dD48L3N2Zz4="
	},
	{
		id: "rw-oz-racing",
		name: "OZ Racing",
		src: oz_racing_default$1
	},
	{
		id: "rw-volk-racing",
		name: "Volk Racing",
		src: volk_racing_default$1
	},
	{
		id: "rw-rotiform",
		name: "Rotiform",
		src: rotiform_default$1
	},
	{
		id: "rw-yokohama",
		name: "Yokohama",
		src: yokohama_default$1
	},
	{
		id: "rw-vossen",
		name: "Vossen",
		src: vossen_default$1
	},
	{
		id: "rw-bmw-m",
		name: "BMW M",
		src: bmw_m_default$1
	},
	{
		id: "rw-subaru-sti",
		name: "Subaru STI",
		src: subaru_sti_default$1
	},
	{
		id: "rw-volkswagen",
		name: "Volkswagen",
		src: volkswagen_default$1
	},
	{
		id: "rw-tsw",
		name: "TSW",
		src: tsw_default$1
	}
];
var DECAL_SCALE_MIN = .55;
var DECAL_SCALE_MAX = 1.45;
function clampDecalScale(v) {
	const n = Number(v);
	if (!Number.isFinite(n)) return 1;
	return Math.max(DECAL_SCALE_MIN, Math.min(DECAL_SCALE_MAX, n));
}
function partOwned(list, id) {
	return !!id && Array.isArray(list) && list.includes(id);
}
function decalPrice(id) {
	let h = 2166136261;
	const s = String(id || "");
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return 480 + ((h >>> 0) % 8) * 160;
}
function decalPriceLabel(id) {
	return decalPrice(id).toLocaleString("en-GB") + " AC¢";
}
function ownsDecalId(id, ownedList) {
	return decalPrice(id) <= 0 || partOwned(ownedList, id);
}
function persistedAlloyId(selected, committed, ownedList, priceOf) {
	const freeOrOwned = (id) => {
		if (!id || id === "stock") return true;
		const price = typeof priceOf === "function" ? Number(priceOf(id)) || 0 : 0;
		return !(price > 0) || partOwned(ownedList, id);
	};
	if (freeOrOwned(selected)) return selected || "stock";
	if (freeOrOwned(committed)) return committed || "stock";
	return "stock";
}
function persistedDecalRows(placed, ownedList, hold) {
	const rows = [];
	for (const p of placed || []) {
		if (p && ownsDecalId(p.id, ownedList)) rows.push({
			id: p.id,
			snap: p.snap,
			scale: p.scale || 1
		});
	}
	const prev = hold && hold.prev;
	if (prev && ownsDecalId(prev.id, ownedList) && !rows.some((r) => r.snap === prev.snap)) rows.push({
		id: prev.id,
		snap: prev.snap,
		scale: prev.scale || 1
	});
	return rows;
}
var SNAP_POINTS = [
	{
		id: "door-l",
		name: "Left door",
		u: .02,
		v: .42,
		w: .5,
		dir: [
			1,
			0,
			0
		],
		width: .46
	},
	{
		id: "door-r",
		name: "Right door",
		u: .98,
		v: .42,
		w: .5,
		dir: [
			-1,
			0,
			0
		],
		width: .46
	},
	{
		id: "quarter-l",
		name: "Left rear quarter",
		u: .04,
		v: .46,
		w: .22,
		dir: [
			1,
			0,
			0
		],
		width: .36
	},
	{
		id: "quarter-r",
		name: "Right rear quarter",
		u: .96,
		v: .46,
		w: .22,
		dir: [
			-1,
			0,
			0
		],
		width: .36
	},
	{
		id: "bonnet",
		name: "Bonnet",
		u: .5,
		v: .92,
		w: .78,
		dir: [
			0,
			-1,
			0
		],
		width: .56
	},
	{
		id: "roof",
		name: "Roof",
		u: .5,
		v: .98,
		w: .46,
		dir: [
			0,
			-1,
			0
		],
		width: .5
	},
	{
		id: "wing-f",
		name: "Front wing",
		u: .5,
		v: .32,
		w: .96,
		dir: [
			0,
			0,
			-1
		],
		width: .36
	},
	{
		id: "wing-r",
		name: "Rear wing",
		u: .5,
		v: .85,
		w: .07,
		dir: [
			0,
			-1,
			0
		],
		width: .44
	}
];
function carBodyBox(car) {
	const box = new Box3();
	car?.traverse?.((o) => {
		if (!o.isMesh || o.userData?.decal || o.userData?.snap || !o.visible) return;
		box.expandByObject(o);
	});
	if (box.isEmpty() && car) box.setFromObject(car, true);
	return box;
}
function collectBodyMeshes(car) {
	const exterior = [];
	const fallback = [];
	car?.traverse?.((o) => {
		if (!o.isMesh || !o.visible || o.userData?.decal || o.userData?.snap || !o.geometry) return;
		const cat = classifyPart(o);
		if (cat === "exterior") exterior.push(o);
		if (![
			"tyre",
			"alloys",
			"glass",
			"plate",
			"calipers",
			"interior",
			"rollbar"
		].includes(cat) && !o.material?.transparent) fallback.push(o);
	});
	return {
		exterior,
		fallback
	};
}
function castSurfaceHit(ray, targets, origin, dir) {
	if (!targets.length) return null;
	ray.set(origin, dir);
	const hits = ray.intersectObjects(targets, false);
	if (!hits.length) return null;
	const hit = hits[0];
	let normal = dir.clone().negate();
	if (hit.face?.normal) {
		normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
		if (normal.dot(dir) > 0) normal.negate();
	}
	return {
		position: hit.point.clone(),
		normal,
		targetMesh: hit.object
	};
}
function probeSnapPoint(p, box, size, ray, exterior, fallback) {
	const dir = new Vector3(...p.dir || [
		0,
		-1,
		0
	]).normalize();
	const baseOrigin = new Vector3(box.min.x + size.x * p.u, box.min.y + size.y * p.v, box.min.z + size.z * p.w);
	const margin = Math.max(size.x, size.y, size.z, 1) * .6 + .5;
	const probes = [[0, 0]];
	if (Math.abs(dir.x) > .5) probes.push([0, .06], [0, -.06], [.08, 0], [-.08, 0]);
	else if (Math.abs(dir.y) > .5) probes.push([0, .06], [0, -.06], [0, .12], [0, -.12]);
	else probes.push([.08, 0], [-.08, 0], [.16, 0]);
	for (const targets of [exterior, fallback]) {
		if (!targets.length) continue;
		for (const [dv, dw] of probes) {
			const hit = castSurfaceHit(ray, targets, new Vector3(box.min.x + size.x * p.u, box.min.y + size.y * Math.max(.05, Math.min(.98, p.v + dv)), box.min.z + size.z * Math.max(.02, Math.min(.98, p.w + dw))).addScaledVector(dir, -margin), dir);
			if (hit) return hit;
		}
		if (p.id === "wing-f") {
			const topDir = new Vector3(0, -1, 0);
			const hit = castSurfaceHit(ray, targets, new Vector3(baseOrigin.x, box.max.y + margin, box.min.z + size.z * .92), topDir);
			if (hit) return hit;
		} else if (p.id === "wing-r") {
			const rearDir = new Vector3(0, 0, 1);
			const hit = castSurfaceHit(ray, targets, new Vector3(baseOrigin.x, box.min.y + size.y * .65, box.min.z - margin), rearDir);
			if (hit) return hit;
		}
	}
	return {
		position: baseOrigin,
		normal: dir.clone().negate(),
		targetMesh: null
	};
}
function snapPointsFor(car) {
	car?.updateMatrixWorld?.(true);
	const box = carBodyBox(car);
	const size = box.getSize(new Vector3());
	const { exterior, fallback } = collectBodyMeshes(car);
	const ray = new Raycaster();
	return SNAP_POINTS.map((p) => {
		const hit = probeSnapPoint(p, box, size, ray, exterior, fallback);
		return {
			...p,
			position: hit.position,
			normal: hit.normal,
			targetMesh: hit.targetMesh
		};
	});
}
function nearestSnap(points, hit) {
	let best = points[0], dist = 1e400;
	for (const p of points) {
		const d = p.position.distanceTo(hit);
		if (d < dist) {
			best = p;
			dist = d;
		}
	}
	return best;
}
function decalQuaternion(normal) {
	const zAxis = normal.clone().normalize();
	const upHint = Math.abs(zAxis.y) > .72 ? new Vector3(0, 0, -1) : new Vector3(0, 1, 0);
	const xAxis = new Vector3().crossVectors(upHint, zAxis).normalize();
	const yAxis = new Vector3().crossVectors(zAxis, xAxis).normalize();
	const basis = new Matrix4().makeBasis(xAxis, yAxis, zAxis);
	return new Quaternion().setFromRotationMatrix(basis);
}
function applyDecalGeometry(mesh, point, car, w, h) {
	const normal = point?.normal ? point.normal.clone().normalize() : new Vector3(0, 1, 0);
	const quat = decalQuaternion(normal);
	if (point?.targetMesh?.geometry) try {
		const euler = new Euler().setFromQuaternion(quat, "XYZ");
		const depth = Math.max(.18, Math.min(w, h) * .65);
		const projected = new DecalGeometry(point.targetMesh, point.position, euler, new Vector3(w, h, depth));
		if (projected.attributes?.position?.count > 0) {
			if (car?.matrixWorld) {
				car.updateMatrixWorld(true);
				const inv = car.matrixWorld.clone().invert();
				projected.applyMatrix4(inv);
			}
			mesh.geometry?.dispose?.();
			mesh.geometry = projected;
			mesh.position.set(0, 0, 0);
			mesh.quaternion.identity();
			mesh.scale.set(1, 1, 1);
			return;
		}
		projected.dispose();
	} catch {}
	mesh.geometry?.dispose?.();
	mesh.geometry = new PlaneGeometry(w, h);
	mesh.position.copy(point.position).addScaledVector(normal, .008);
	mesh.quaternion.copy(quat);
	mesh.scale.set(1, 1, 1);
}
var loader = new TextureLoader();
function makeDecalMesh(src, width = .42, opts = {}) {
	const mat = new MeshStandardMaterial({
		transparent: true,
		depthTest: true,
		depthWrite: false,
		roughness: .35,
		metalness: .05,
		polygonOffset: true,
		polygonOffsetFactor: -4,
		polygonOffsetUnits: -4,
		side: 2
	});
	const baseWidth = opts.point?.width || width;
	const scale = clampDecalScale(opts.scale ?? 1);
	const mesh = new Mesh(new PlaneGeometry(baseWidth * scale, baseWidth * scale * .42), mat);
	mesh.visible = false;
	mesh.renderOrder = 4;
	mesh.userData.decal = true;
	mesh.userData.baseWidth = baseWidth;
	mesh.userData.decalScale = scale;
	mesh.userData.decalAspect = 2.2;
	if (opts.point) mesh.userData.decalPoint = opts.point;
	if (opts.car) mesh.userData.decalCar = opts.car;
	mesh.userData.decalSrc = src;
	let resolveReady;
	mesh.userData.decalReady = new Promise((r) => {
		resolveReady = r;
	});
	const doneReady = () => {
		if (resolveReady) {
			const fn = resolveReady;
			resolveReady = null;
			fn();
		}
	};
	loader.load(src, (tex) => {
		tex.colorSpace = SRGBColorSpace;
		tex.anisotropy = 4;
		mat.map = tex;
		mat.needsUpdate = true;
		const iw = tex.image?.naturalWidth || tex.image?.width || 0;
		const ih = tex.image?.naturalHeight || tex.image?.height || 0;
		const aspect = iw && ih ? iw / ih : 2.2;
		mesh.userData.decalAspect = aspect;
		const sc = clampDecalScale(mesh.userData.decalScale ?? 1);
		const w0 = (mesh.userData.baseWidth || width) * sc;
		const maxH = w0 * .58;
		const h = Math.min(maxH, w0 / Math.max(.4, aspect));
		const w = h * aspect;
		mesh.userData.decalSize = {
			w,
			h
		};
		if (mesh.userData.decalPoint) applyDecalGeometry(mesh, mesh.userData.decalPoint, mesh.userData.decalCar, w, h);
		else {
			mesh.geometry?.dispose?.();
			mesh.geometry = new PlaneGeometry(w, h);
		}
		mesh.visible = true;
		doneReady();
		opts.onReady?.();
	}, void 0, () => {
		doneReady();
	});
	return mesh;
}
function orientDecal(mesh, point, car) {
	const centre = carBodyBox(car).getCenter(new Vector3());
	const normal = point.normal ? point.normal.clone().normalize() : point.position.clone().sub(centre).normalize();
	const resolved = {
		...point,
		normal
	};
	mesh.userData.decalPoint = resolved;
	mesh.userData.decalCar = car;
	const w = mesh.userData.decalSize?.w || resolved.width || mesh.userData.baseWidth || .42;
	applyDecalGeometry(mesh, resolved, car, w, mesh.userData.decalSize?.h || w * .42);
}
function resizeDecal(mesh, scale) {
	if (!mesh?.userData?.decal) return;
	const sc = clampDecalScale(scale);
	mesh.userData.decalScale = sc;
	const aspect = mesh.userData.decalAspect || 2.2;
	const w0 = (mesh.userData.baseWidth || .42) * sc;
	const maxH = w0 * .58;
	const h = Math.min(maxH, w0 / Math.max(.4, aspect));
	const w = h * aspect;
	mesh.userData.decalSize = {
		w,
		h
	};
	if (mesh.userData.decalPoint && mesh.userData.decalCar) applyDecalGeometry(mesh, mesh.userData.decalPoint, mesh.userData.decalCar, w, h);
	else {
		mesh.geometry?.dispose?.();
		mesh.geometry = new PlaneGeometry(w, h);
	}
}
async function rasterizeImageToDds(img, size = 256) {
	if (!img || typeof document === "undefined") return null;
	try {
		const iw = img.naturalWidth || img.width || size;
		const ih = img.naturalHeight || img.height || size;
		const scale = Math.min(size / Math.max(1, iw), size / Math.max(1, ih));
		const w = Math.max(16, Math.round(iw * scale));
		const h = Math.max(16, Math.round(ih * scale));
		const cv = document.createElement("canvas");
		cv.width = w;
		cv.height = h;
		const ctx = cv.getContext("2d", { willReadFrequently: true });
		if (!ctx) return null;
		ctx.clearRect(0, 0, w, h);
		ctx.drawImage(img, 0, 0, w, h);
		const rgba = ctx.getImageData(0, 0, w, h).data;
		return encodeDDS(rgba, w, h);
	} catch {
		return null;
	}
}
/**
* Pack all placed showroom 3D decals into an Assetto Corsa KN5 v5 buffer aligned to the car's KN5 root node.
* @param {{ id: string, snap: string, scale?: number, mesh: T.Mesh }[]} placed
* @param {T.Object3D} car
* @returns {Promise<Uint8Array | null>}
*/
async function exportDecalsKn5(placed, car) {
	if (!Array.isArray(placed) || !placed.length || !car) return null;
	await Promise.all(placed.map((p) => p?.mesh?.userData?.decalReady ? Promise.race([p.mesh.userData.decalReady, new Promise((r) => setTimeout(r, 2500))]) : null));
	car.updateMatrixWorld(true);
	const centered = car.children.find((c) => c.name === "Ground alignment") || car;
	const invRoot = (centered.children[0] || centered).matrixWorld.clone().invert();
	const textures = [];
	const materials = [];
	const meshes = [];
	const texIndexById = /* @__PURE__ */ new Map();
	for (let i = 0; i < placed.length; i++) {
		const item = placed[i];
		const mesh = item?.mesh;
		const geo = mesh?.geometry;
		const posAttr = geo?.getAttribute?.("position");
		if (!posAttr || posAttr.count < 3) continue;
		let matId = texIndexById.get(item.id);
		if (matId == null) {
			const ddsBytes = await rasterizeImageToDds(mesh.material?.map?.image, 256);
			if (!ddsBytes) continue;
			const safeId = String(item.id || "decal").replace(/[^a-z0-9_-]/gi, "_");
			const texName = "apex_decal_" + safeId + ".dds";
			matId = materials.length;
			textures.push({
				name: texName,
				bytes: ddsBytes
			});
			materials.push({
				name: "APEX_DECAL_MAT_" + safeId,
				shader: "ksPerPixel",
				blend: 1,
				alphaTest: 0,
				depthMode: 1,
				diffuseTex: texName,
				props: [
					["ksAmbient", .45],
					["ksDiffuse", .92],
					["ksSpecular", .2],
					["ksSpecularEXP", 24]
				]
			});
			texIndexById.set(item.id, matId);
		}
		mesh.updateMatrixWorld(true);
		const toKn5 = invRoot.clone().multiply(mesh.matrixWorld);
		const normMat = new Matrix3().getNormalMatrix(toKn5);
		const normAttr = geo.getAttribute("normal");
		const uvAttr = geo.getAttribute("uv");
		const vCount = Math.min(posAttr.count, 65535);
		const positions = new Float32Array(vCount * 3);
		const normals = new Float32Array(vCount * 3);
		const uvs = new Float32Array(vCount * 2);
		const tmpP = new Vector3();
		const tmpN = new Vector3();
		for (let v = 0; v < vCount; v++) {
			tmpP.fromBufferAttribute(posAttr, v).applyMatrix4(toKn5);
			if (normAttr) tmpN.fromBufferAttribute(normAttr, v).applyMatrix3(normMat).normalize();
			else tmpN.set(0, 1, 0);
			tmpP.addScaledVector(tmpN, .002);
			positions[v * 3] = tmpP.x;
			positions[v * 3 + 1] = tmpP.y;
			positions[v * 3 + 2] = tmpP.z;
			normals[v * 3] = tmpN.x;
			normals[v * 3 + 1] = tmpN.y;
			normals[v * 3 + 2] = tmpN.z;
			const u = uvAttr ? uvAttr.getX(v) : 0;
			const tv = uvAttr ? uvAttr.getY(v) : 0;
			uvs[v * 2] = u;
			uvs[v * 2 + 1] = 1 - tv;
		}
		const idxAttr = geo.getIndex();
		let indices;
		if (idxAttr) {
			const n = Math.min(idxAttr.count, Math.floor(idxAttr.count / 3) * 3);
			indices = new Uint16Array(n);
			for (let k = 0; k < n; k++) indices[k] = Math.min(vCount - 1, idxAttr.getX(k));
		} else {
			const n = Math.floor(vCount / 3) * 3;
			indices = new Uint16Array(n);
			for (let k = 0; k < n; k++) indices[k] = k;
		}
		if (indices.length < 3) continue;
		meshes.push({
			name: "APEX_DECAL_" + i + "_" + String(item.snap || "p").replace(/[^a-z0-9_-]/gi, "_"),
			positions,
			normals,
			uvs,
			indices,
			matId,
			transparent: true,
			castShadow: false
		});
	}
	if (!meshes.length) return null;
	return buildKn5({
		rootName: "APEX_DECALS_ROOT",
		textures,
		materials,
		meshes
	});
}
var ALLOY_CATALOG = [
	{
		id: "stock",
		brand: "Factory",
		name: "Stock Alloys",
		finish: "Original",
		price: 0,
		priceLabel: "Free",
		thumb: "data:image/svg+xml;utf8," + encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 96 96\"><defs><radialGradient id=\"g\" cx=\"50%\" cy=\"46%\" r=\"54%\"><stop offset=\"0%\" stop-color=\"#2a3340\"/><stop offset=\"100%\" stop-color=\"#0f141b\"/></radialGradient></defs><rect width=\"96\" height=\"96\" rx=\"10\" fill=\"url(#g)\"/><circle cx=\"48\" cy=\"48\" r=\"33\" fill=\"none\" stroke=\"#9fb0c4\" stroke-width=\"5\"/><circle cx=\"48\" cy=\"48\" r=\"10\" fill=\"none\" stroke=\"#9fb0c4\" stroke-width=\"3\"/><g stroke=\"#9fb0c4\" stroke-width=\"4\" stroke-linecap=\"round\"><line x1=\"48\" y1=\"17\" x2=\"48\" y2=\"38\"/><line x1=\"77.5\" y1=\"38.4\" x2=\"57.5\" y2=\"44.9\"/><line x1=\"66.2\" y1=\"73.1\" x2=\"53.9\" y2=\"56.1\"/><line x1=\"29.8\" y1=\"73.1\" x2=\"42.1\" y2=\"56.1\"/><line x1=\"18.5\" y1=\"38.4\" x2=\"38.5\" y2=\"44.9\"/></g></svg>"),
		glb: null
	},
	{
		id: "bmw-m-826m",
		brand: "BMW M",
		name: "BMW M Style 826M",
		finish: "Jet Black",
		price: 3400,
		priceLabel: "3,400 AC¢",
		thumb: bmw_826m_thumb_default,
		glb: bmw_826m_default,
		logoRadiusFrac: .265
	},
	{
		id: "subaru-sti-5spoke",
		brand: "Subaru STI",
		name: "Subaru WRX STI 5-Spoke",
		finish: "Gold",
		price: 1400,
		priceLabel: "1,400 AC¢",
		thumb: subaru_sti_5spoke_thumb_default,
		glb: subaru_sti_5spoke_default,
		logoRadiusFrac: .135
	},
	{
		id: "vw-estoril",
		brand: "Volkswagen",
		name: "Volkswagen Estoril",
		finish: "Diamond-Cut Black",
		price: 2100,
		priceLabel: "2,100 AC¢",
		thumb: vw_estoril_thumb_default,
		glb: vw_estoril_default,
		logoRadiusFrac: .14
	},
	{
		id: "oz-rally-racing",
		brand: "OZ Racing",
		name: "OZ Racing Rally Racing",
		finish: "Race White",
		price: 1280,
		priceLabel: "1,280 AC¢",
		thumb: oz_rally_racing_thumb_default,
		glb: oz_rally_racing_default,
		logoRadiusFrac: .15
	},
	{
		id: "oz-superturismo-lm",
		brand: "OZ Racing",
		name: "OZ Racing Superturismo LM",
		finish: "Matte Black",
		price: 1480,
		priceLabel: "1,480 AC¢",
		thumb: oz_superturismo_lm_thumb_default,
		glb: oz_superturismo_lm_default,
		logoRadiusFrac: .26
	},
	{
		id: "oz-ultraleggera-hlt",
		brand: "OZ Racing",
		name: "OZ Racing Ultraleggera HLT",
		finish: "Race Gold",
		price: 1920,
		priceLabel: "1,920 AC¢",
		thumb: oz_ultraleggera_hlt_thumb_default,
		glb: oz_ultraleggera_hlt_default,
		logoRadiusFrac: .16
	},
	{
		id: "oz-leggera-hlt",
		brand: "OZ Racing",
		name: "OZ Racing Leggera HLT",
		finish: "Grigio Corsa",
		price: 1760,
		priceLabel: "1,760 AC¢",
		thumb: oz_leggera_hlt_thumb_default,
		glb: oz_leggera_hlt_default,
		logoRadiusFrac: .14
	},
	{
		id: "oz-superturismo-evo",
		brand: "OZ Racing",
		name: "OZ Racing Superturismo Evoluzione",
		finish: "Dark Graphite",
		price: 1640,
		priceLabel: "1,640 AC¢",
		thumb: oz_superturismo_evo_thumb_default,
		glb: oz_superturismo_evo_default,
		logoRadiusFrac: .27
	},
	{
		id: "oz-formula-hlt",
		brand: "OZ Racing",
		name: "OZ Racing Formula HLT",
		finish: "Titanium Silver",
		price: 1560,
		priceLabel: "1,560 AC¢",
		thumb: oz_formula_hlt_thumb_default,
		glb: oz_formula_hlt_default,
		logoRadiusFrac: .22
	},
	{
		id: "bbs-lm",
		brand: "BBS",
		name: "BBS LM",
		finish: "Gold / Polished Lip",
		price: 4400,
		priceLabel: "4,400 AC¢",
		thumb: bbs_lm_thumb_default,
		glb: bbs_lm_default,
		logoRadiusFrac: .14
	},
	{
		id: "volk-te037",
		brand: "Volk Racing",
		name: "Volk Racing TE037 6061",
		finish: "Champagne Bronze",
		price: 3600,
		priceLabel: "3,600 AC¢",
		thumb: volk_te037_thumb_default,
		glb: volk_te037_default,
		logoRadiusFrac: .13
	},
	{
		id: "rotiform-six",
		brand: "Rotiform",
		name: "Rotiform SIX",
		finish: "Anthracite / Polished Lip",
		price: 1280,
		priceLabel: "1,280 AC¢",
		thumb: rotiform_six_thumb_default,
		glb: rotiform_six_default,
		logoRadiusFrac: .15
	},
	{
		id: "yokohama-avs-5",
		brand: "Yokohama AVS",
		name: "Yokohama AVS Model 5",
		finish: "Bright Silver",
		price: 2200,
		priceLabel: "2,200 AC¢",
		thumb: yokohama_avs_5_thumb_default,
		glb: yokohama_avs_5_default,
		logoRadiusFrac: .15
	},
	{
		id: "vossen-lc109t",
		brand: "Vossen",
		name: "Vossen LC-109T",
		finish: "Brushed Silver",
		price: 5200,
		priceLabel: "5,200 AC¢",
		thumb: vossen_lc109t_thumb_default,
		glb: vossen_lc109t_default,
		logoRadiusFrac: .16
	},
	{
		id: "tsw-sebring",
		brand: "TSW",
		name: "TSW Sebring",
		finish: "Matte Silver",
		price: 1240,
		priceLabel: "1,240 AC¢",
		thumb: tsw_sebring_thumb_default,
		glb: tsw_sebring_default,
		logoRadiusFrac: .15
	},
	{
		id: "bbs-e07",
		brand: "BBS",
		name: "BBS Motorsport E07",
		finish: "Racing Silver",
		price: 4800,
		priceLabel: "4,800 AC¢",
		thumb: bbs_e07_thumb_default,
		glb: bbs_e07_default,
		logoRadiusFrac: .24
	},
	{
		id: "bbs-super-rs",
		brand: "BBS",
		name: "BBS Super RS",
		finish: "Satin Black",
		price: 4200,
		priceLabel: "4,200 AC¢",
		thumb: bbs_super_rs_thumb_default,
		glb: bbs_super_rs_default,
		logoRadiusFrac: .24
	},
	{
		id: "bbs-ch-r",
		brand: "BBS",
		name: "BBS CH-R",
		finish: "Brilliant Silver",
		price: 2160,
		priceLabel: "2,160 AC¢",
		thumb: bbs_ch_r_thumb_default,
		glb: bbs_ch_r_default,
		logoRadiusFrac: .22
	},
	{
		id: "bbs-fi-r",
		brand: "BBS",
		name: "BBS FI-R",
		finish: "Satin Platinum",
		price: 6400,
		priceLabel: "6,400 AC¢",
		thumb: bbs_fi_r_thumb_default,
		glb: bbs_fi_r_default,
		logoRadiusFrac: .18
	},
	{
		id: "bbs-ci-r",
		brand: "BBS",
		name: "BBS CI-R",
		finish: "Satin Titanium",
		price: 2360,
		priceLabel: "2,360 AC¢",
		thumb: bbs_ci_r_thumb_default,
		glb: bbs_ci_r_default,
		logoRadiusFrac: .18
	},
	{
		id: "fox-five-double-spoke",
		brand: "Fox Racing",
		name: "HIRO",
		finish: "Satin Silver With Polished Lip",
		price: 590,
		priceLabel: "590 AC¢",
		thumb: fox_five_double_spoke_thumb_default,
		glb: fox_five_double_spoke_default,
		logoRadiusFrac: .16
	},
	{
		id: "fox-multi-spoke",
		brand: "Fox Racing",
		name: "PF3",
		finish: "Satin Bronze",
		price: 530,
		priceLabel: "530 AC¢",
		thumb: fox_multi_spoke_thumb_default,
		glb: fox_multi_spoke_default,
		logoRadiusFrac: .16
	},
	{
		id: "fox-black-red",
		brand: "Fox Racing",
		name: "VR3",
		finish: "Satin Black With Red Lip",
		price: 650,
		priceLabel: "650 AC¢",
		thumb: fox_black_red_thumb_default,
		glb: fox_black_red_default,
		logoRadiusFrac: .16
	},
	{
		id: "fox-black-silver-close",
		brand: "Fox Racing",
		name: "HIRO",
		finish: "Gloss Black With Polished Lip",
		price: 590,
		priceLabel: "590 AC¢",
		thumb: fox_black_silver_close_thumb_default,
		glb: fox_black_silver_close_default,
		logoRadiusFrac: .16
	},
	{
		id: "fox-black-silver-five",
		brand: "Fox Racing",
		name: "FX004",
		finish: "Gloss Black",
		price: 530,
		priceLabel: "530 AC¢",
		thumb: fox_black_silver_five_thumb_default,
		glb: fox_black_silver_five_default,
		logoRadiusFrac: .16
	},
	{
		id: "fox-black-silver-multi",
		brand: "Fox Racing",
		name: "BMA",
		finish: "Black Polish",
		price: 530,
		priceLabel: "530 AC¢",
		thumb: fox_black_silver_multi_thumb_default,
		glb: fox_black_silver_multi_default,
		logoRadiusFrac: .16
	},
	{
		id: "fox-black-multi",
		brand: "Fox Racing",
		name: "FX9",
		finish: "Gloss Black",
		price: 530,
		priceLabel: "530 AC¢",
		thumb: fox_black_multi_thumb_default,
		glb: fox_black_multi_default,
		logoRadiusFrac: .16
	},
	{
		id: "fox-heavy-duty-black",
		brand: "Fox Racing",
		name: "ADV",
		finish: "Satin Black",
		price: 520,
		priceLabel: "520 AC¢",
		thumb: fox_heavy_duty_black_thumb_default,
		glb: fox_heavy_duty_black_default,
		logoRadiusFrac: .16
	},
	{
		id: "fox-midnight-spoke",
		brand: "Fox Racing",
		name: "PF3",
		finish: "Gloss Black",
		price: 530,
		priceLabel: "530 AC¢",
		thumb: fox_midnight_spoke_thumb_default,
		glb: fox_midnight_spoke_default,
		logoRadiusFrac: .16
	},
	{
		id: "fox-motorsport",
		brand: "Fox Racing",
		name: "VR4",
		finish: "Satin Silver",
		price: 560,
		priceLabel: "560 AC¢",
		thumb: fox_motorsport_thumb_default,
		glb: fox_motorsport_default,
		logoRadiusFrac: .16
	},
	{
		id: "fox-silver-spoke",
		brand: "Fox Racing",
		name: "FX004",
		finish: "Silver",
		price: 340,
		priceLabel: "340 AC¢",
		thumb: fox_silver_spoke_thumb_default,
		glb: fox_silver_spoke_default,
		logoRadiusFrac: .16
	},
];
var ALLOY_BRANDS = [
	{
		id: "fox-racing",
		name: "Fox Racing",
		match: ["Fox Racing"],
		logo: fox_brand_default
	},
	{
		id: "oz-racing",
		name: "OZ Racing",
		match: ["OZ Racing"],
		logo: oz_racing_default
	},
	{
		id: "bbs",
		name: "BBS",
		match: ["BBS"],
		logo: bbs_default
	},
	{
		id: "volk-racing",
		name: "Volk Racing",
		match: ["Volk Racing"],
		logo: volk_racing_default
	},
	{
		id: "rotiform",
		name: "Rotiform",
		match: ["Rotiform"],
		logo: rotiform_default
	},
	{
		id: "yokohama",
		name: "Yokohama",
		match: ["Yokohama AVS", "Yokohama"],
		logo: yokohama_default
	},
	{
		id: "vossen",
		name: "Vossen",
		match: ["Vossen"],
		logo: vossen_default
	},
	{
		id: "bmw-m",
		name: "BMW M",
		match: ["BMW M"],
		logo: bmw_m_default
	},
	{
		id: "subaru-sti",
		name: "Subaru STI",
		match: ["Subaru STI"],
		logo: subaru_sti_default
	},
	{
		id: "volkswagen",
		name: "Volkswagen",
		match: ["Volkswagen"],
		logo: volkswagen_default
	},
	{
		id: "tsw",
		name: "TSW",
		match: ["TSW"],
		logo: tsw_default
	}
];
function alloysForBrand(brandId) {
	const brand = ALLOY_BRANDS.find((b) => b.id === brandId);
	if (!brand) return [];
	return ALLOY_CATALOG.filter((a) => a.id !== "stock" && brand.match.includes(a.brand));
}
function alloyCardHtml(a, extraClass = "") {
	return "<button type=\"button\" class=\"apx-alloy-card" + (extraClass ? " " + extraClass : "") + "\" data-alloy=\"" + a.id + "\" aria-pressed=\"" + (a.id === "stock" ? "true" : "false") + "\"><img src=\"" + a.thumb + "\" alt=\"" + a.name + "\"><span class=\"apx-alloy-meta\"><small>" + a.brand + "</small><strong>" + a.name + "</strong><em>" + (a.finish || "") + "</em><span class=\"apx-alloy-price\">" + a.priceLabel + "</span></span></button>";
}
/** Alloys tab markup: Stock pinned on top, then one logo tile per brand; a tile opens that brand's rim list. */
function alloyMenuHtml() {
	const stock = ALLOY_CATALOG.find((a) => a.id === "stock") || ALLOY_CATALOG[0];
	const tiles = ALLOY_BRANDS.map((b) => {
		const count = alloysForBrand(b.id).length;
		return "<button type=\"button\" class=\"apx-alloy-brand\" data-alloy-brand=\"" + b.id + "\" aria-pressed=\"false\" title=\"" + b.name + "\"><span class=\"apx-alloy-brand-logo\"><img src=\"" + b.logo + "\" alt=\"" + b.name + " logo\"></span><span class=\"apx-alloy-brand-name\">" + b.name + "</span><span class=\"apx-alloy-brand-count\">" + count + (count === 1 ? " rim" : " rims") + "</span></button>";
	}).join("");
	return "<p class=\"apx-alloy-hint\">Pick a brand to see its rims. A rim you have not bought is only a preview until you pay for the set.</p><div class=\"apx-alloy-stock\" data-alloy-stock>" + alloyCardHtml(stock, "apx-alloy-stock-card") + "</div><div class=\"apx-alloy-brands\" data-alloy-brands>" + tiles + "</div><div class=\"apx-alloy-brandview\" data-alloy-brandview hidden><div class=\"apx-alloy-brandhead\"><button type=\"button\" class=\"apx-alloy-back\" data-alloy-back aria-label=\"Back to brands\">&#8592; Brands</button><span class=\"apx-alloy-brandhead-logo\"><img data-alloy-brandhead-logo src=\"\" alt=\"\"></span><strong data-alloy-brandhead-name></strong></div><div class=\"apx-alloy-list\" data-alloy-brandlist></div></div>";
}
function alloyBrandListHtml(brandId) {
	return alloysForBrand(brandId).map((a) => alloyCardHtml(a)).join("");
}
function findAlloy(id) {
	return ALLOY_CATALOG.find((a) => a.id === id) || ALLOY_CATALOG[0];
}
var WHEEL_NODE_RE = /^(?:WHEEL|RIM)_(LF|RF|LR|RR)$/i;
var TYRE_RE = /(?:^|[^a-z0-9])(tyre|tire|gomma|rubber|tread|sidewall|slick)(?:[^a-z0-9]|$)/i;
var BRAKE_RE = /brake|calip|pinza|rotor|discofreno|(?:^|[^a-z0-9])discs?(?:[^a-z0-9]|$)/i;
var WHEEL_LOGO_RE = /logo|badge|emblem|crest|roundel|cent(?:er|re)[_ -]?cap|hub[_ -]?cap/i;
var RIM_RE = /(?:^|[^a-z0-9])(rim|rims|alloy|alloys|cerchion[ei]|cerchi|felge|jante|spoke|spokes|hub|hubcap|cent(?:er|re)[_ -]?cap|rim[_ -]?cap|wheel[_ -]?cap|rim[_ -]?logo|lug|lugs|bolt|bolts|nut|nuts|wheel_disk)(?:[^a-z0-9]|$)|blur/i;
function meshBlob(mesh) {
	return [
		mesh?.name || "",
		mesh?.material?.name || "",
		mesh?.userData?.diffuse || "",
		mesh?.material?.map?.name || ""
	].join(" ").toLowerCase();
}
function isStockRimMesh(mesh, wheelDiam = 0) {
	if (!mesh?.isMesh) return false;
	if (mesh.userData?.apexCustomAlloy) return false;
	const blob = meshBlob(mesh);
	if (TYRE_RE.test(blob)) return false;
	if (BRAKE_RE.test(blob)) return false;
	if (RIM_RE.test(blob)) return true;
	if (WHEEL_LOGO_RE.test(blob)) return true;
	if (wheelDiam > .1) {
		const box = new Box3().setFromObject(mesh);
		if (!box.isEmpty()) {
			const sz = box.getSize(new Vector3());
			const diam = Math.max(sz.y, sz.z);
			if (diam >= wheelDiam * .36 && diam <= wheelDiam * .88) return true;
		}
	}
	return false;
}
function findWheelNodes(car) {
	if (!car) return [];
	const bySlot = /* @__PURE__ */ new Map();
	const fallback = /* @__PURE__ */ new Map();
	car.traverse((o) => {
		const m = String(o.name || "").match(WHEEL_NODE_RE);
		if (!m) return;
		const slot = m[1].toUpperCase();
		if (/^WHEEL_/i.test(o.name)) {
			if (!bySlot.has(slot)) bySlot.set(slot, {
				slot,
				side: slot.startsWith("L") ? "left" : "right",
				node: o
			});
		} else if (!fallback.has(slot)) fallback.set(slot, {
			slot,
			side: slot.startsWith("L") ? "left" : "right",
			node: o
		});
	});
	const out = [];
	for (const slot of [
		"LF",
		"RF",
		"LR",
		"RR"
	]) {
		const hit = bySlot.get(slot) || fallback.get(slot);
		if (hit) out.push(hit);
	}
	return out;
}
var templateCache = /* @__PURE__ */ new Map();
var sharedLoader = null;
function getLoader() {
	if (!sharedLoader) {
		sharedLoader = new GLTFLoader();
		sharedLoader.setMeshoptDecoder(MeshoptDecoder);
	}
	return sharedLoader;
}
async function loadAlloyTemplate(url) {
	if (templateCache.has(url)) return templateCache.get(url);
	const promise = new Promise((resolve, reject) => {
		getLoader().load(url, (gltf) => {
			const scene = gltf.scene;
			scene.updateMatrixWorld(true);
			const box = new Box3().expandByObject(scene, true);
			resolve({
				scene,
				size: box.getSize(new Vector3()),
				center: box.getCenter(new Vector3())
			});
		}, void 0, reject);
	});
	templateCache.set(url, promise);
	try {
		return await promise;
	} catch (err) {
		templateCache.delete(url);
		throw err;
	}
}
function clearCustomAlloys(car) {
	if (!car) return;
	const remove = [];
	car.traverse((o) => {
		if (o.userData?.apexCustomAlloyRoot) {
			remove.push(o);
			return;
		}
		if (o.isMesh && o.userData && "_origAlloyVisible" in o.userData) {
			o.visible = o.userData._origAlloyVisible;
			delete o.userData._origAlloyVisible;
		}
	});
	for (const r of remove) {
		r.parent?.remove(r);
		disposeTree(r);
	}
}
var LOGO_PROTECT_FRACTION = .265;
function localRadialRadius(mesh) {
	const g = mesh.geometry;
	if (!g) return 0;
	if (!g.boundingBox) g.computeBoundingBox();
	const bb = g.boundingBox;
	if (!bb) return 0;
	return Math.max(Math.abs(bb.min.x), Math.abs(bb.max.x), Math.abs(bb.min.y), Math.abs(bb.max.y));
}
function protectCentreLogos(material, radius) {
	if (!material || !(radius > 0)) return material;
	material.userData = {
		...material.userData || {},
		apexLogoRadius: radius
	};
	material.onBeforeCompile = (shader) => {
		shader.uniforms.uApexLogoRadius = { value: radius };
		shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vApexAlloyPos;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvApexAlloyPos = position;");
		shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vApexAlloyPos;\nuniform float uApexLogoRadius;").replace("#include <color_fragment>", [
			"#include <color_fragment>",
			"{",
			"  float apexR = length(vApexAlloyPos.xy);",
			"  float apexKeep = 1.0 - smoothstep(uApexLogoRadius * 0.97, uApexLogoRadius, apexR);",
			"  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb / max(diffuse, vec3(1e-4)), apexKeep);",
			"}"
		].join("\n"));
	};
	material.customProgramCacheKey = () => "apex-alloy-logo-protect";
	material.needsUpdate = true;
	return material;
}
function tintCustomAlloys(car, hex = "#ffffff") {
	if (!car) return;
	const isIdle = !hex || hex.toLowerCase() === "#ffffff";
	const target = new Color(isIdle ? "#ffffff" : hex);
	car.traverse((o) => {
		if (!o.isMesh || !o.userData?.apexCustomAlloy || !o.material) return;
		const mats = Array.isArray(o.material) ? o.material : [o.material];
		for (const m of mats) {
			if (!m.color || WHEEL_LOGO_RE.test(m.name || "")) continue;
			if (isIdle && m.userData?.origColor) m.color.copy(m.userData.origColor);
			else m.color.copy(target);
		}
	});
}
async function applyCustomAlloy(car, alloyId, opts = {}) {
	clearCustomAlloys(car);
	const entry = findAlloy(alloyId);
	if (!car || !entry.glb) return {
		ok: true,
		id: entry.id,
		applied: 0
	};
	const tpl = await loadAlloyTemplate(entry.glb);
	car.updateMatrixWorld(true);
	const carCenter = new Box3().setFromObject(car).getCenter(new Vector3());
	const wheels = findWheelNodes(car);
	if (!wheels.length) return {
		ok: false,
		id: entry.id,
		applied: 0,
		reason: "No wheel nodes found"
	};
	const srcDiam = Math.max(tpl.size.y, tpl.size.z) || .4572;
	const srcWidth = tpl.size.x || .1302;
	let applied = 0;
	for (const { slot, side, node } of wheels) {
		node.updateMatrixWorld(true);
		const wheelBox = new Box3().setFromObject(node);
		const wheelSize = wheelBox.getSize(new Vector3());
		const wheelDiam = Math.max(wheelSize.y, wheelSize.z);
		const rimMeshes = [];
		node.traverse((o) => {
			if (isStockRimMesh(o, wheelDiam)) rimMeshes.push(o);
		});
		const rimBox = new Box3();
		for (const m of rimMeshes) if (m.visible) rimBox.expandByObject(m);
		if (rimBox.isEmpty()) for (const m of rimMeshes) rimBox.expandByObject(m);
		let worldCenter;
		let diamWorld;
		let widthWorld;
		if (!rimBox.isEmpty()) {
			worldCenter = rimBox.getCenter(new Vector3());
			const rs = rimBox.getSize(new Vector3());
			diamWorld = Math.max(rs.y, rs.z);
			widthWorld = rs.x;
		} else {
			worldCenter = wheelBox.getCenter(new Vector3());
			diamWorld = wheelDiam * .68;
			widthWorld = wheelSize.x * .85;
		}
		if (!diamWorld || diamWorld < .15) diamWorld = .46;
		widthWorld = Math.max(diamWorld * .24, Math.min(diamWorld * .65, widthWorld || diamWorld * .42));
		for (const m of rimMeshes) {
			if (!("_origAlloyVisible" in m.userData)) m.userData._origAlloyVisible = m.visible;
			m.visible = false;
		}
		const clone = tpl.scene.clone(true);
		clone.traverse((o) => {
			if (!o.isMesh) return;
			o.userData.apexCustomAlloy = true;
			o.castShadow = true;
			o.receiveShadow = true;
			if (o.material) {
				const cloneMat = (mat) => {
					const c = mat.clone();
					c.userData = {
						...c.userData || {},
						origColor: c.color ? c.color.clone() : new Color(0xffffff)
					};
					c.envMapIntensity = Math.max(c.envMapIntensity ?? 1, 1.35);
					protectCentreLogos(c, localRadialRadius(o) * (entry.logoRadiusFrac ?? LOGO_PROTECT_FRACTION));
					return c;
				};
				o.material = Array.isArray(o.material) ? o.material.map(cloneMat) : cloneMat(o.material);
			}
		});
		const wrapper = new Group();
		wrapper.name = "APEX_CUSTOM_ALLOY_" + slot;
		wrapper.userData.apexCustomAlloyRoot = true;
		wrapper.userData.alloyId = entry.id;
		const localPos = node.worldToLocal(worldCenter.clone());
		const ws = node.getWorldScale(new Vector3());
		const sx = widthWorld / srcWidth / (Math.abs(ws.x) || 1);
		const sy = diamWorld / srcDiam / (Math.abs(ws.y) || 1);
		const sz = diamWorld / srcDiam / (Math.abs(ws.z) || 1);
		const outwardSign = Math.sign(worldCenter.x - carCenter.x) || (side === "left" ? 1 : -1);
		wrapper.position.copy(localPos);
		wrapper.rotation.set(0, outwardSign < 0 ? Math.PI : 0, 0);
		wrapper.scale.set(sx, sy, sz);
		wrapper.add(clone);
		node.add(wrapper);
		applied++;
	}
	if (opts.tintColor) tintCustomAlloys(car, opts.tintColor);
	return {
		ok: applied > 0,
		id: entry.id,
		applied
	};
}
// src/renderer/src/components/showroom/library.js
var clean = (id) => id.replace(/^ks_/i, "").replace(/^\.+/, "").replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
var isMain = (name) => /\.kn5$/i.test(name) && !/collider/i.test(name);
var isPreview = (name) => /^preview\.(jpg|jpeg|png|webp)$/i.test(name);
var rank = (file, id) => file.name.toLowerCase() === id.toLowerCase() + ".kn5" ? 0 : /(?:^|[._ -])(?:lod[ _-]?(?:[b-z]|0*[1-9]\d*)|low(?:_?res|_?detail)?|lr)(?=[._ -])/i.test(file.name) ? 2 : 1;
function localCar(id, models, styles, photos) {
	models.sort((a, b) => rank(a, id) - rank(b, id) || b.size - a.size);
	const row = {
		uid: "cars:" + id,
		id,
		name: clean(id),
		key: styles.keys().next().value || "",
		local: models.length ? {
			file: models[0],
			styles
		} : null
	};
	row.photo = async () => photos.get(row.key) || photos.values().next().value || null;
	return row;
}
function folderRows(files) {
	const grouped = /* @__PURE__ */ new Map();
	for (const f of files) {
		let [dir, id, ...rest] = (f.webkitRelativePath || "").split("/");
		if (/^assettocorsa$/i.test(dir) && id?.toLowerCase() === "content" && /^cars(?:[-_]off)?$/i.test(rest[0])) {
			dir = rest.shift();
			id = rest.shift();
		}
		if (!(rest.length === 1 && isMain(f.name)) && !(rest.length === 3 && rest[0].toLowerCase() === "skins" && /\.(dds|png|jpe?g|webp)$/i.test(f.name)) && !(rest.length === 2 && rest[0].toLowerCase() === "ui" && isPreview(f.name))) continue;
		const uid = dir + ":" + id;
		let data = grouped.get(uid);
		if (!data) {
			data = {
				id,
				models: [],
				styles: /* @__PURE__ */ new Map(),
				photos: /* @__PURE__ */ new Map()
			};
			grouped.set(uid, data);
		}
		if (rest.length === 1) data.models.push(f);
		else if (isPreview(f.name) && f.size <= 0xc00000) data.photos.set(rest[1], f);
		else if (rest.length === 3 && /\.(dds|png)$/i.test(f.name) && !/^livery\.png$/i.test(f.name)) {
			const name = rest[1];
			if (!data.styles.has(name)) data.styles.set(name, []);
			data.styles.get(name).push(f);
		}
	}
	return Array.from(grouped.values()).filter((a) => a.models.length || a.photos.size).map((a) => localCar(a.id, a.models, a.styles, a.photos)).sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
}
async function handleRows(parent) {
	const rows = [];
	for await (const [id, dir] of parent.entries()) {
		if (dir.kind !== "directory") continue;
		const row = {
			uid: "cars:" + id,
			id,
			name: clean(id)
		};
		async function read() {
			if (row.ready) return;
			const models = [], styles = /* @__PURE__ */ new Map(), photos = /* @__PURE__ */ new Map();
			for await (const [n, h] of dir.entries()) {
				if (h.kind === "file" && isMain(n)) models.push(await h.getFile());
				if (h.kind !== "directory" || n.toLowerCase() !== "skins") continue;
				for await (const [key, sub] of h.entries()) {
					if (sub.kind !== "directory") continue;
					for await (const [name, file] of sub.entries()) {
						if (file.kind !== "file") continue;
						if (isPreview(name)) {
							const f = await file.getFile();
							if (f.size <= 0xc00000) photos.set(key, f);
						} else if (/\.(dds|png)$/i.test(name) && !/^livery\.png$/i.test(name)) {
							if (!styles.has(key)) styles.set(key, []);
							styles.get(key).push(await file.getFile());
						}
					}
				}
			}
			Object.assign(row, localCar(id, models, styles, photos), { ready: true });
		}
		row.load = async () => {
			await read();
			return row.local;
		};
		row.photo = async () => {
			await read();
			return row.ready ? row.photo() : null;
		};
		rows.push({
			dir,
			row
		});
	}
	let i = 0;
	const results = [];
	async function verify() {
		while (i < rows.length) {
			const { dir, row } = rows[i++];
			try {
				for await (const [name, h] of dir.entries()) if (h.kind === "file" && isMain(name)) {
					results.push(row);
					break;
				}
			} catch {}
		}
	}
	await Promise.all(Array.from({ length: 6 }, verify));
	return results.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
}
// src/renderer/src/components/showroom/collection.js
var base = (name) => name.split(/[\\/]/).pop().toLowerCase();
var shortName = (n) => n.replace(/\.kn5$/i, "").replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
function collection(root, options, actions) {
	const career = Array.isArray(options?.cars), personal = career ? [...options.cars] : [], $ = (q) => root.querySelector(q), back = $("[data-cmd=prev]"), next = $("[data-cmd=next]"), caption = $(".apx-cap"), title = $(".apx-car"), note = $(".apx-note"), select = $("select");
	let installed = [], rows = personal, index = Math.max(0, rows.findIndex((c) => c.uid === options?.selected || c.id === options?.selected)), serial = 0, request = null, processing = false, alive = true, loadingList = false, photoURL = "", current = null;
	const positions = [index, 0];
	const panel = document.createElement("aside");
	panel.className = "apx-library";
	panel.hidden = true;
	panel.setAttribute("aria-label", "Browse cars");
	panel.innerHTML = `<div class="al-header"><strong>Car library</strong><button data-lib="close" aria-label="Close car library">✕</button></div><div class="al-types"><button data-lib="personal">${career ? "Owned" : "Imported"}</button><button data-lib="installed">Installed</button><button data-lib="rescan" title="Refresh installed cars">${career ? "Refresh" : "Choose folder"}</button></div><input type="search" aria-label="Find car" placeholder="Search name or folder…"><p role="status"></p><div class="al-rows"></div><input type="file" data-bulk webkitdirectory multiple hidden>`;
	root.appendChild(panel);
	const search = $(".apx-library [type=search]"), list = $(".al-rows"), trigger = $("[data-cmd=library]"), status = $(".apx-library p"), photoBtn = $("[data-cmd=photo]");
	const photo = document.createElement("figure");
	photo.className = "apx-photo";
	photo.hidden = true;
	photo.innerHTML = "<img alt=\"Local car preview\"><figcaption>CONTENT MANAGER &nbsp; / &nbsp; PHOTO</figcaption>";
	root.appendChild(photo);
	const image = photo.querySelector("img");
	function hidePhoto() {
		photo.hidden = true;
		image.removeAttribute("src");
		if (photoURL) URL.revokeObjectURL(photoURL);
		photoURL = "";
		root.classList.remove("apx-photograph");
		photoBtn.textContent = "Photo";
	}
	function label() {
		const n = rows.length;
		caption.textContent = (rows === installed ? "INSTALLED" : career ? "OWNED" : "IMPORTED") + "   /   " + (n ? `${index + 1} of ${n}` : "Empty");
		back.disabled = next.disabled = n < 2;
		root.dataset.index = String(index);
		title.textContent = rows[index]?.name || "Trackside Pavilion";
		photoBtn.hidden = !rows[index]?.photo;
		photoBtn.disabled = !n;
	}
	function renderList() {
		for (const k of ["personal", "installed"]) $(`[data-lib=${k}]`).setAttribute("aria-pressed", String(k === "installed" === (rows === installed)));
		const term = search.value.toLowerCase().trim(), frag = document.createDocumentFragment();
		let count = 0;
		rows.forEach((row, i) => {
			if (!`${row.name} ${row.id || ""}`.toLowerCase().includes(term)) return;
			count++;
			const b = document.createElement("button");
			b.dataset.pick = String(i);
			b.textContent = row.name;
			b.setAttribute("aria-pressed", String(i === index));
			const sub = document.createElement("small");
			sub.textContent = row.id || row.local?.file.name || "";
			b.appendChild(sub);
			frag.appendChild(b);
		});
		list.replaceChildren(frag);
		status.textContent = loadingList ? "Scanning local cars…" : rows.length ? `${count} of ${rows.length} cars · Select to view` : career ? "No owned cars yet. Try Installed." : "Choose your Assetto Corsa content\\cars folder or import individual KN5s.";
	}
	function show(on) {
		panel.hidden = !on;
		trigger.setAttribute("aria-expanded", String(on));
		if (on) {
			search.value = "";
			renderList();
			search.focus();
			list.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest" });
		} else trigger.focus();
	}
	function requestRow(i, justPhoto = false) {
		if (!alive || !rows.length || actions.blocked()) return;
		index = (i + rows.length) % rows.length;
		const row = rows[index];
		positions[Number(rows === installed)] = index;
		current = row;
		hidePhoto();
		label();
		actions.clear();
		select.hidden = true;
		note.title = "";
		note.textContent = "Loading " + row.name + " …";
		request = {
			row,
			seq: ++serial,
			justPhoto
		};
		if (!panel.hidden) renderList();
		run();
	}
	async function tryPhoto(row, stale, reason) {
		const blob = await row.photo?.();
		if (!blob || stale() || blob.size > 0xc00000 || ![
			"image/jpeg",
			"image/png",
			"image/webp"
		].includes(blob.type)) return false;
		const url = URL.createObjectURL(blob), probe = new Image();
		probe.src = url;
		try {
			await probe.decode();
		} catch {
			URL.revokeObjectURL(url);
			return false;
		}
		if (stale()) {
			URL.revokeObjectURL(url);
			return false;
		}
		photoURL = url;
		image.src = url;
		image.alt = row.name + " — local preview";
		photo.hidden = false;
		root.classList.add("apx-photograph");
		root.dataset.loaded = "photo";
		photoBtn.hidden = false;
		photoBtn.textContent = "Try 3D";
		note.textContent = reason ? "Photo preview · 3D unavailable for this model" : "Local photo · choose Try 3D to return";
		note.title = reason || "";
		return true;
	}
	async function run() {
		if (processing || !request) return;
		processing = true;
		actions.busy(true);
		try {
			while (request && alive) {
				const { row, seq, justPhoto } = request;
				request = null;
				const stale = () => !alive || seq !== serial;
				try {
					if (justPhoto && await tryPhoto(row, stale, "").catch(() => false)) continue;
					if (stale()) continue;
					const src = row.local || await row.load?.();
					if (stale()) continue;
					if (!src) throw new Error("Model unavailable. Link the AC car in Garage or choose a local KN5.");
					const files = src.styles?.get(row.key) || [], maps = /* @__PURE__ */ new Map();
					let bytes;
					if (src.file) {
						window.__apexAlloyAllowed = void 0;
						window.__apexAlloyLocal = true;
						window.__apexShowroomCarId = row.id || "";
						window.__apexShowroomCarUid = row.uid || "";
						if (!src.file.size || src.file.size > 536870912) throw new Error("Choose a car .kn5 under 512 MB.");
						if (files.reduce((v, f) => v + f.size, 0) > 402653184) throw new Error("Skin data exceeds 384 MB.");
						for (const f of files) {
							if (stale()) break;
							maps.set(base(f.name), await f.arrayBuffer());
						}
						if (stale()) continue;
						bytes = await src.file.arrayBuffer();
					} else {
						bytes = src.model;
						for (const t of src.textures || []) maps.set(base(t.name), t.data);
						if (src.path) window.__apexCarPath = src.path;
						if (src.skin) window.__apexCarSkin = src.skin;
						window.__apexShowroomInstalled = !!row.installed || rows === installed;
						window.__apexShowroomCarId = row.id || "";
						window.__apexShowroomCarUid = row.uid || "";
						window.__apexAlloyLocal = false;
						window.__apexAlloyAllowed = typeof src.alloyAllowed === "boolean" ? src.alloyAllowed : void 0;
					}
					if (stale()) continue;
					const key = src.file ? row.key : src.skin;
					await actions.mount(bytes, maps, src.file?.name || src.name, key, stale);
					if (stale()) continue;
					const styles = src.styles || /* @__PURE__ */ new Map();
					const skinList = src.skins || [...styles.keys()];
					select.replaceChildren(new Option("Embedded paint", ""), ...skinList.map((s) => {
						const label = s.replaceAll("_", " ");
						const kind = /(^|[^a-z0-9])int([^a-z0-9]|$)|interior|cockpit|cabin|inside|(^|[^a-z0-9])dash/i.test(s) ? " (Interior)" : " (Exterior)";
						return new Option(label + kind, s);
					}));
					select.hidden = !skinList.length;
					select.value = key || "";
					const applySkin = async (s) => {
						if (row.skin) {
							const next = await row.skin(s);
							if (next && !stale()) {
								const m = /* @__PURE__ */ new Map();
								for (const t of next.textures || []) m.set(base(t.name), t.data);
								if (next.path) window.__apexCarPath = next.path;
								window.__apexCarSkin = s;
								window.__apexShowroomInstalled = !!row.installed || rows === installed;
								window.__apexShowroomCarId = row.id || "";
								window.__apexShowroomCarUid = row.uid || "";
								window.__apexAlloyLocal = false;
								window.__apexAlloyAllowed = typeof next.alloyAllowed === "boolean" ? next.alloyAllowed : void 0;
								await actions.mount(next.model, m, next.name, s, stale);
							}
						} else if (row.local) {
							row.key = s;
							window.__apexCarSkin = s;
							requestRow(index);
						}
					};
					select.onchange = () => {
						if (select.value) {
							const ext = root.querySelector("[data-tint=exterior]");
							if (ext) ext.value = "#ffffff";
						}
						applySkin(select.value);
					};
					if (actions.specs && row.specs) row.specs().then((info) => {
						if (!stale()) actions.specs(info);
					}).catch(() => {});
					if (justPhoto) actions.message("No local preview photo. Showing 3D instead.");
				} catch (err) {
					if (stale()) continue;
					const reason = err.message || "Could not open car.";
					note.textContent = reason;
					note.title = note.textContent;
					root.dataset.loaded = "unavailable";
					actions.message(note.textContent, true);
					hidePhoto();
				}
			}
		} finally {
			processing = false;
			if (alive) actions.busy(false);
		}
	}
	function activate(group) {
		if (actions.blocked()) return;
		rows = group;
		search.value = "";
		index = Math.min(positions[Number(rows === installed)], Math.max(0, rows.length - 1));
		renderList();
		if (rows.length) {
			requestRow(index);
			return;
		}
		serial++;
		request = null;
		current = null;
		hidePhoto();
		actions.clear();
		label();
		select.hidden = true;
		note.textContent = career ? "No owned cars. Browse Installed to display local cars." : "Choose a car folder or open a KN5.";
	}
	async function scan(files) {
		if (loadingList || !alive) return;
		loadingList = true;
		renderList();
		try {
			let found;
			if (files) found = folderRows(files);
			else if (options.installed) found = await options.installed();
			else if (window.showDirectoryPicker) try {
				found = await handleRows(await window.showDirectoryPicker({
					id: "apexCars",
					mode: "read"
				}));
			} catch (e) {
				if (e.name === "AbortError") return;
				$("[data-bulk]").click();
				return;
			}
			else {
				$("[data-bulk]").click();
				return;
			}
			if (!alive) return;
			if (!found.length) {
				actions.message(career ? "No cars found. Check your AC installation path and rescan." : "Choose the cars directory inside assettocorsa\\content.", true);
				return;
			}
			const prior = installed[positions[1]]?.uid;
			installed = found;
			positions[1] = Math.max(0, installed.findIndex((v) => v.uid === prior));
			activate(installed);
		} catch (e) {
			actions.message("The car library could not be read. Check folder access.", true);
		} finally {
			loadingList = false;
			if (alive) renderList();
		}
	}
	search.oninput = renderList;
	search.onkeydown = (e) => {
		if (e.key === "Enter") list.querySelector("button")?.click();
		if (e.key === "Escape") {
			e.preventDefault();
			show(false);
		}
	};
	$("[data-bulk]").onchange = (e) => {
		if (e.target.files.length) scan(Array.from(e.target.files));
		e.target.value = "";
	};
	panel.onclick = (e) => {
		const b = e.target.closest("button");
		if (!b) return;
		const k = b.dataset.lib;
		if (k === "close") show(false);
		else if (k === "installed") {
			if (installed.length) activate(installed);
			else scan();
		} else if (k === "personal") activate(personal);
		else if (k === "rescan") scan();
		else if (b.dataset.pick != null) {
			requestRow(+b.dataset.pick);
			show(false);
		}
	};
	function add(list) {
		if (!alive || actions.blocked()) return;
		const files = Array.from(list);
		if (!files.length) return;
		if (files.some((f) => /^(?:cars(?:[-_]off)?\/[^/]+\/|assettocorsa\/content\/cars\/)[^/]*.*\.kn5$/i.test(f.webkitRelativePath || ""))) {
			show(true);
			scan(files);
			return;
		}
		const models = files.filter((f) => /\.kn5$/i.test(f.name) && !/^collider\.kn5$/i.test(f.name) && !/(?:^|[\\/])(?:extension|animations|skins)[\\/]/i.test(f.webkitRelativePath || ""));
		if (!models.length) {
			actions.message("Choose an extracted main KN5 or a car folder, not a collider or archive.", true);
			return;
		}
		const folder = !!models[0].webkitRelativePath, styles = /* @__PURE__ */ new Map();
		let cover;
		for (const f of files) {
			if (/^preview\.(jpe?g|png|webp)$/i.test(f.name)) {
				cover ??= f;
				continue;
			}
			if (!/\.(dds|png)$/i.test(f.name)) continue;
			const path = f.webkitRelativePath || "";
			const key = path ? path.match(/\/skins\/([^/]+)\/[^/]+$/i)?.[1] : "Selected skin";
			if (!key) continue;
			if (!styles.has(key)) styles.set(key, []);
			styles.get(key).push(f);
		}
		if (folder) models.sort((a, b) => b.size - a.size);
		if (career && rows.length) {
			if (!folder && models.length !== 1) {
				actions.message("Choose one main KN5 for the selected car.", true);
				return;
			}
			const row = rows[index];
			row.local = {
				file: models[0],
				styles
			};
			row.key = styles.keys().next().value || "";
			if (cover) row.photo = () => cover;
			requestRow(index);
			return;
		}
		if (career) {
			actions.message("Choose an installed car or a career slot first.");
			return;
		}
		const first = personal.length;
		for (const file of folder ? [models[0]] : models) {
			const useStyles = folder || models.length === 1 ? styles : /* @__PURE__ */ new Map();
			personal.push({
				uid: String(personal.length),
				name: shortName(file.name),
				local: {
					file,
					styles: useStyles
				},
				key: useStyles.keys().next().value || "",
				photo: cover ? () => cover : null
			});
		}
		rows = personal;
		requestRow(first);
	}
	const move = (delta) => {
		if (rows.length > 1) requestRow(index + delta);
	};
	label();
	if (rows.length) queueMicrotask(() => requestRow(index));
	else note.textContent = career ? "Choose Library → Installed to browse local cars." : "Library → Installed: select assettocorsa\\content\\cars.";
	return {
		move,
		add,
		toggle: () => show(panel.hidden),
		get visible() {
			return !panel.hidden;
		},
		close: () => show(false),
		photo: () => {
			if (current) requestRow(index, photo.hidden);
		},
		stop() {
			alive = false;
			serial++;
			request = null;
			select.onchange = null;
			hidePhoto();
			personal.length = 0;
			installed.length = 0;
		}
	};
}
// src/shared/career/alloyEligibility.ts
var ALLOY_RESTRICTED_NOTICE = "Custom alloys are only available on road, BTCC, and GT cars.";
var FORMULA_SERIES = /* @__PURE__ */ new Set([
	"kart",
	"formula",
	"f1",
	"f2",
	"f3"
]);
var FORMULA_CLASS = /* @__PURE__ */ new Set([
	"kart",
	"formula",
	"formula-junior"
]);
/** Sports prototypes catalogued with a prototype body that Kunos itself files as Vintage GT. */
var VINTAGE_GT_PROTO_IDS = /* @__PURE__ */ new Set([
	"vin-porsche-917k",
	"vin-porsche-917-30",
	"vin-porsche-908"
]);
var normName = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
var folderOf = (p) => (p || "").split(/[\\/]/).filter(Boolean).pop()?.toLowerCase() || "";
var folderIndex = null;
var nameIndex = null;
function indexes() {
	if (folderIndex && nameIndex) return {
		folderIndex,
		nameIndex
	};
	folderIndex = /* @__PURE__ */ new Map();
	nameIndex = /* @__PURE__ */ new Map();
	for (const c of recCars()) {
		for (const s of c.sims) {
			if (s.sim !== "ac") continue;
			for (const id of [...s.ids, ...Object.values(s.variants || {})]) if (id) folderIndex.set(id.toLowerCase(), c);
		}
		if (c.acFolderGuess) folderIndex.set(c.acFolderGuess.toLowerCase(), c);
		if (c.credit?.folder) folderIndex.set(c.credit.folder.toLowerCase(), c);
		folderIndex.set(c.id.toLowerCase(), c);
		const n = normName(c.name);
		if (n && !nameIndex.has(n)) nameIndex.set(n, c);
	}
	return {
		folderIndex,
		nameIndex
	};
}
/** Catalogue classification. Returns null when the catalogue entry is not decisive. */
function classifyCatalogCar(c) {
	const blocked = (reason) => ({
		allowed: false,
		reason,
		source: "catalog"
	});
	if (c.series === "kart" || c.class === "kart" || c.body === "kart") return blocked("kart");
	if (FORMULA_SERIES.has(c.series) || c.body === "formula" || FORMULA_CLASS.has(c.class)) return blocked("formula");
	if (c.class === "historic-formula" && c.body !== "hatch" && c.body !== "coupe" && c.body !== "rally" && c.body !== "beetle") return blocked("formula");
	if (VINTAGE_GT_PROTO_IDS.has(c.id)) return {
		allowed: true,
		reason: "vintage GT",
		source: "catalog"
	};
	if (c.body === "proto" || c.class === "lmp2" || c.class === "lmp3" || c.class === "lmp1") return blocked("prototype");
	return {
		allowed: true,
		reason: "road / BTCC / GT",
		source: "catalog"
	};
}
var KART_RE = /(^|[^a-z0-9])(kart|karts|karting|gokart|gokarts|go kart|superkart|superkarts|modkart)([^a-z0-9]|$)/i;
var FORMULA_WORD_RE = /(^|[^a-z0-9])(formula|formule|formular|openwheel|open wheel|single seater|singleseater)([^a-z0-9]|$)/i;
var FORMULA_NUM_RE = /(^|[^a-z0-9])(f1|f2|f3|f4|formula ?[1234e]|formule ?[1234])([^a-z0-9]|$)/i;
var PROTO_RE = /(^|[^a-z0-9])(lmp ?[123]?|lmh|lmdh|prototype|prototypes|proto ?c|group c|dpi|can am|canam)([^a-z0-9]|$)/i;
var CLOSED_RALLY_RE = /(^|[^a-z0-9])(rally|rallye|rally2|rally3|rally4|rally5|wrc|hillclimb|hill climb|pikes ?peak|pikespeak)([^a-z0-9]|$)/i;
var ROAD_GT_RE = /(^|[^a-z0-9])(street|road|roadsport|roadsportcar|road car|road cars|trackday|street\/trackday|hatchback|hot hatchback|hot hatch|supercar|supercars|hypercar|hypercars|sportscars|sportscar|gt|gt1|gt2|gt3|gt4|gt5|gte|gtc|gtd|gtr|trrgt3|touring|btcc|wtcc|tcr|cup|clubsport|trackspec|track spec|rally|rallye|rally2|rally3|rally4|rally5|wrc|kitcar|vintage gt)([^a-z0-9]|$)/i;
function tokensBlob(parts) {
	return parts.filter(Boolean).map((s) => String(s).replace(/[_\-.]+/g, " ")).join(" | ");
}
/** ui_car.json classification. Returns null when ui metadata is absent or indecisive. */
function classifyUiCar(info) {
	const uiClass = (info.uiClass || "").trim();
	const tags = (info.uiTags || []).map((t) => String(t));
	if (!uiClass && !tags.length) return null;
	const tagBlob = tokensBlob([uiClass, ...tags]);
	const blocked = (reason) => ({
		allowed: false,
		reason,
		source: "ui"
	});
	if (KART_RE.test(tagBlob)) return blocked("kart");
	const tagList = tags.map((t) => t.toLowerCase().replace(/^#/, "").trim());
	const single = tagList.includes("singleseater") || tagList.includes("single seater");
	const gp = tagList.includes("gp") || tagList.includes("formula");
	if (CLOSED_RALLY_RE.test(tokensBlob([
		folderOf(info.folder),
		info.name,
		info.uiName,
		uiClass,
		...tags
	])) && !KART_RE.test(tagBlob)) return {
		allowed: true,
		reason: "rally / hillclimb",
		source: "ui"
	};
	if (single && (gp || !ROAD_GT_RE.test(tokensBlob(tags)))) return blocked("formula");
	if (gp && !ROAD_GT_RE.test(tokensBlob(tags))) return blocked("formula");
	if (PROTO_RE.test(tagBlob) && !/vintage gt/i.test(tagBlob)) return blocked("prototype");
	if (ROAD_GT_RE.test(tagBlob)) return {
		allowed: true,
		reason: "road / BTCC / GT",
		source: "ui"
	};
	return null;
}
/** Folder / name fallback with word boundaries. */
function classifyByName(info) {
	const blob = tokensBlob([
		folderOf(info.folder),
		info.name,
		info.uiName
	]);
	if (!blob.trim()) return null;
	const blocked = (reason) => ({
		allowed: false,
		reason,
		source: "name"
	});
	if (KART_RE.test(blob)) return blocked("kart");
	if (PROTO_RE.test(blob)) return blocked("prototype");
	if (FORMULA_WORD_RE.test(blob)) return blocked("formula");
	if (FORMULA_NUM_RE.test(blob) && !ROAD_GT_RE.test(blob)) return blocked("formula");
	if (ROAD_GT_RE.test(blob)) return {
		allowed: true,
		reason: "road / BTCC / GT",
		source: "name"
	};
	return null;
}
function catalogCarFor(info) {
	const { folderIndex, nameIndex } = indexes();
	if (info.carId && folderIndex.has(info.carId.toLowerCase())) return folderIndex.get(info.carId.toLowerCase());
	const folder = folderOf(info.folder);
	if (folder && folderIndex.has(folder)) return folderIndex.get(folder);
	for (const n of [info.uiName, info.name]) {
		const k = n ? normName(n) : "";
		if (k && nameIndex.has(k)) return nameIndex.get(k);
	}
	return null;
}
function alloyEligibility(info) {
	if (info.series || info.carClass || info.body) {
		const direct = classifyCatalogCar({
			id: info.carId || "",
			series: info.series || "",
			class: info.carClass || "",
			body: info.body || "",
			name: info.name || ""
		});
		if (direct) return direct;
	}
	const cat = catalogCarFor(info);
	if (cat) {
		const r = classifyCatalogCar(cat);
		if (r) return r;
	}
	return classifyUiCar(info) ?? classifyByName(info) ?? {
		allowed: true,
		reason: "unclassified road car",
		source: "default"
	};
}
function isAlloyCustomisationAllowed(info) {
	return alloyEligibility(info).allowed;
}
// src/shared/career/setupPhysics.ts
var clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));
function snapStep(value, min, max, step) {
	const clamped = clamp(value, min, max);
	if (!Number.isFinite(step) || step <= 0) return clamped;
	const snapped = min + Math.round((clamped - min) / step) * step;
	return clamp(Number(snapped.toFixed(4)), min, max);
}
var normTyre = (s) => s.trim().toLowerCase();
/** Saved exact compound (compoundIndex / compoundName) if the car still has it, otherwise null. */
function exactCompound(s, tyres) {
	if (!s) return null;
	const idx = s.compoundIndex;
	const name = typeof s.compoundName === "string" ? normTyre(s.compoundName) : "";
	if (idx === void 0 || idx === null || !Number.isFinite(Number(idx))) {
		if (!name || !tyres.length) return null;
	}
	if (!tyres.length) return idx !== void 0 && idx !== null && Number.isFinite(Number(idx)) ? Math.round(Number(idx)) : null;
	const byIndex = idx !== void 0 && idx !== null ? tyres.find((t) => t.index === Math.round(Number(idx))) : void 0;
	if (byIndex && (!name || normTyre(byIndex.name) === name || !byIndex.name)) return byIndex.index;
	if (name) {
		const byName = tyres.find((t) => normTyre(t.name) === name);
		if (byName) return byName.index;
	}
	return byIndex ? byIndex.index : null;
}
function isWetCompound(t) {
	const name = normTyre(t.name);
	const short = normTyre(t.shortName);
	return /\bwet\b|rain|intermediate|\binter\b/.test(name) || /^(wet|w|rain|inter)$/.test(short);
}
/**
* How well a real compound matches a career UI choice. Higher is better; 0 = no match.
* Exact short-name / name matches outrank keyword matches, so "cup" cannot beat an actual Semislicks compound.
*/
function tyreMatchScore(id, t) {
	const name = normTyre(t.name);
	const short = normTyre(t.shortName);
	const wet = isWetCompound(t);
	if (id !== "WET" && wet) return 0;
	switch (id) {
		case "SM":
			if (short === "sm") return 100;
			if (/^semi[\s-]*slicks?$/.test(name)) return 95;
			if (/semi[\s-]*slick/.test(name)) return 90;
			if (/\bcup\b/.test(name) || /cup/.test(short)) return 40;
			if (/trofeo|r888/.test(name) || /trofeo|r888/.test(short)) return 35;
			if (/slick\s*soft|soft\s*slick/.test(name)) return 30;
			if (/\bsoft\b/.test(name)) return 20;
			if (short === "s") return 15;
			return 0;
		case "ST":
			if (short === "st") return 100;
			if (name === "street") return 95;
			if (/street|road/.test(name)) return 80;
			if (/sport\s*4|ps4|eco|touring/.test(name)) return 60;
			if (/vintage|classic/.test(name) || short === "sv" || short === "v") return 40;
			return 0;
		case "M":
			if (short === "m") return 100;
			if (/\bmedium\b/.test(name)) return 90;
			if (/\bsport\b/.test(name) && !/cup|semi/.test(name)) return 30;
			return 0;
		case "H":
			if (short === "h") return 100;
			if (/\bhard\b/.test(name)) return 90;
			if (/endurance/.test(name)) return 50;
			return 0;
		case "WET":
			if (short === "wet" || short === "w") return 100;
			if (wet) return 90;
			return 0;
	}
	return 0;
}
/** Match a career TyrePresetId (ST/SM/M/H/WET) to the car's closest real tyre compound index. */
function resolveTyreCompoundIndex(compound, tyres) {
	const preset = TYRE_PRESETS.find((t) => t.id === compound) ?? TYRE_PRESETS[1];
	if (!tyres.length) return preset.index;
	if (tyres.length === 1) return tyres[0].index;
	let best = null;
	let bestScore = 0;
	for (const t of tyres) {
		const score = tyreMatchScore(compound, t);
		if (score > bestScore) {
			bestScore = score;
			best = t;
		}
	}
	if (best) return best.index;
	return tyres[clamp(preset.index, 0, tyres.length - 1)]?.index ?? 0;
}
var NON_AERO_WING_RE = /soft\s*top|hard\s*top|roof|convertible|wiper|headlight|door|hood|bonnet|trunk|light\s*bar|mud\s*flap|camera|display|not\s*used/i;
function findAeroWings(params) {
	const wings = Object.values(params).filter((p) => /^WING_\d+$/.test(p.key) && !NON_AERO_WING_RE.test(p.name)).sort((a, b) => Number(a.key.slice(5)) - Number(b.key.slice(5)));
	if (!wings.length) return {};
	if (wings.length === 1) {
		const only = wings[0];
		if (/front|splitter|dive|canard/i.test(only.name)) return { front: only };
		return { rear: only };
	}
	const front = wings.find((w) => /front|splitter|dive|canard/i.test(w.name)) ?? wings[0];
	const rear = wings.find((w) => w.key !== front.key && /rear|wing|spoiler|tail/i.test(w.name)) ?? wings[wings.length - 1];
	return {
		front,
		rear: rear.key === front.key ? void 0 : rear
	};
}
var CORNERS = [
	"LF",
	"RF",
	"LR",
	"RR"
];
/** Genuine ride-height item for a corner. PACKER_RANGE_* is bump-stop travel, not ride height. */
function rideParamForCorner(params, corner) {
	const direct = params["ROD_LENGTH_" + corner] || params["HEIGHT_" + corner];
	if (direct) return direct;
	if (corner === "LF" || corner === "RF") return params.ROD_LENGTH_HF || params.HEIGHT_HF || params.ROD_LENGTH_FRONT || params.HEIGHT_FRONT;
	return params.ROD_LENGTH_HR || params.HEIGHT_HR || params.ROD_LENGTH_REAR || params.HEIGHT_REAR;
}
function camberIsTenths(p) {
	return Math.abs(p.min) > 10 || Math.abs(p.max) > 10;
}
/**
* Camber STEP in setup.ini is in tenths of a degree (STEP=1 means 0.1°), unless the step is
* already written as a fraction of a degree (STEP=0.1).
* Returns the snap step in the same units as the section's MIN/MAX.
*/
function camberSnapStep(p) {
	if (camberIsTenths(p)) return p.step >= 1 ? p.step : p.step * 10;
	if (p.step >= 1) return p.step / 10;
	return p.step;
}
function camberStepDegrees(p) {
	const step = camberSnapStep(p);
	return Number((camberIsTenths(p) ? step / 10 : step).toFixed(3));
}
function camberDegreesBounds(p) {
	return camberIsTenths(p) ? {
		min: p.min / 10,
		max: p.max / 10
	} : {
		min: p.min,
		max: p.max
	};
}
function applyCamber(deg, p) {
	const tenths = camberIsTenths(p);
	const snapped = snapStep(tenths ? deg * 10 : deg, p.min, p.max, camberSnapStep(p));
	const acInt = tenths ? Math.round(snapped) : Math.round(snapped * 10);
	const degrees = tenths ? snapped / 10 : snapped;
	return {
		acInt,
		degrees: Number(degrees.toFixed(2))
	};
}
function mapRide(saved, p) {
	const t = clamp((saved - 20) / 100, 0, 1);
	return snapStep(p.min + t * (p.max - p.min), p.min, p.max, p.step);
}
function mapWing(saved, p) {
	const t = clamp(saved / 20, 0, 1);
	return snapStep(p.min + t * (p.max - p.min), p.min, p.max, p.step);
}
function sliderFromMapped(written, p, savedMin, savedMax) {
	if (p.max === p.min) return savedMin;
	return savedMin + clamp((written - p.min) / (p.max - p.min), 0, 1) * (savedMax - savedMin);
}
var unavailableAxis = (unit) => ({
	available: false,
	min: null,
	max: null,
	step: null,
	unit,
	keys: []
});
function axisFromParams(list, unit, toDisplay) {
	if (!list.length) return unavailableAxis(unit);
	const d = toDisplay(list[0]);
	return {
		available: true,
		min: d.min,
		max: d.max,
		step: d.step,
		unit,
		keys: [...new Set(list.map((p) => p.key))]
	};
}
/**
* Pure description of what a car's setup.ini / tyres.ini allow and what a saved showroom setup
* will actually write. Saved format is unchanged: ride 20..120 and wings 0..20 map proportionally
* onto the car's real min..max; camber is in degrees.
*/
function describeCarSetup(profile, savedSetup) {
	const s = normaliseCarSetup(savedSetup);
	const num = (k) => s[k];
	const params = profile?.params ?? {};
	const tyres = profile?.tyres ?? [];
	const hasParams = Object.keys(params).length > 0;
	const compoundMap = {};
	for (const preset of TYRE_PRESETS) compoundMap[preset.id] = resolveTyreCompoundIndex(preset.id, tyres);
	const tyreChoices = tyres.map((t) => ({
		index: t.index,
		name: t.name,
		shortName: t.shortName,
		uiChoices: TYRE_PRESETS.filter((p) => compoundMap[p.id] === t.index).map((p) => p.id)
	}));
	let tyreIndex = resolveTyreCompoundIndex(s.compound, tyres);
	const exact = exactCompound(s, tyres);
	if (exact !== null) tyreIndex = exact;
	const tyreName = tyres.find((t) => t.index === tyreIndex)?.name ?? (TYRE_PRESETS.find((t) => t.id === s.compound) ?? TYRE_PRESETS[1]).name;
	const written = { TYRES: tyreIndex };
	const applied = {
		camberFrontDeg: null,
		camberRearDeg: null,
		camberLF: null,
		camberRF: null,
		camberLR: null,
		camberRR: null,
		rideLF: null,
		rideRF: null,
		rideLR: null,
		rideRR: null,
		rideSlider: null,
		frontWing: null,
		rearWing: null,
		wingFrontSlider: null,
		wingRearSlider: null,
		tyreIndex,
		tyreName,
		compound: s.compound,
		written
	};
	const camberOf = (corner) => params["CAMBER_" + corner];
	const frontCamber = ["LF", "RF"].map(camberOf).filter((p) => !!p);
	const rearCamber = ["LR", "RR"].map(camberOf).filter((p) => !!p);
	const camberDisplay = (p) => ({
		...camberDegreesBounds(p),
		step: camberStepDegrees(p)
	});
	const rideByCorner = {};
	for (const c of CORNERS) rideByCorner[c] = hasParams ? rideParamForCorner(params, c) : void 0;
	const rideParams = CORNERS.map((c) => rideByCorner[c]).filter((p) => !!p);
	const wings = hasParams ? findAeroWings(params) : {};
	if (!hasParams) {
		for (const c of CORNERS) written["CAMBER_" + c] = Math.round(num("camber" + c) * 10);
		for (const c of CORNERS) written["ROD_LENGTH_" + c] = Math.round(num("ride" + c));
		written.WING_1 = Math.round(s.wingFront);
		written.WING_2 = Math.round(s.wingRear);
		applied.camberLF = s.camberLF;
		applied.camberRF = s.camberRF;
		applied.camberLR = s.camberLR;
		applied.camberRR = s.camberRR;
		applied.camberFrontDeg = Number(((s.camberLF + s.camberRF) / 2).toFixed(2));
		applied.camberRearDeg = Number(((s.camberLR + s.camberRR) / 2).toFixed(2));
	}
	const camberApplied = {};
	if (hasParams) {
		for (const c of CORNERS) {
			const p = camberOf(c);
			if (!p) continue;
			const r = applyCamber(num("camber" + c), p);
			written[p.key] = r.acInt;
			camberApplied[c] = r.degrees;
			applied["camber" + c] = r.degrees;
		}
		const avg = (a, b) => a === void 0 && b === void 0 ? null : Number((((a ?? b) + (b ?? a)) / 2).toFixed(2));
		applied.camberFrontDeg = avg(camberApplied.LF, camberApplied.RF);
		applied.camberRearDeg = avg(camberApplied.LR, camberApplied.RR);
		const rideSliders = [];
		const writtenRide = /* @__PURE__ */ new Set();
		for (const c of CORNERS) {
			const p = rideByCorner[c];
			if (!p) continue;
			const mapped = mapRide(num("ride" + c), p);
			const value = Math.round(mapped);
			if (!writtenRide.has(p.key)) {
				written[p.key] = value;
				writtenRide.add(p.key);
			}
			applied["ride" + c] = value;
			rideSliders.push(sliderFromMapped(mapped, p, 20, 120));
		}
		if (rideSliders.length) applied.rideSlider = Number((rideSliders.reduce((a, b) => a + b, 0) / rideSliders.length).toFixed(2));
		if (wings.front) {
			const mapped = mapWing(s.wingFront, wings.front);
			written[wings.front.key] = Math.round(mapped);
			applied.frontWing = Math.round(mapped);
			applied.wingFrontSlider = Number(sliderFromMapped(mapped, wings.front, 0, 20).toFixed(2));
		}
		if (wings.rear) {
			const mapped = mapWing(s.wingRear, wings.rear);
			written[wings.rear.key] = Math.round(mapped);
			applied.rearWing = Math.round(mapped);
			applied.wingRearSlider = Number(sliderFromMapped(mapped, wings.rear, 0, 20).toFixed(2));
		}
		if (rideParams.length) for (const c of CORNERS) {
			const p = params["PRESSURE_" + c];
			if (!p) continue;
			written[p.key] = Math.round(snapStep(num("pressure" + c), p.min, p.max, p.step));
		}
	}
	return {
		camberFront: axisFromParams(frontCamber, "deg", camberDisplay),
		camberRear: axisFromParams(rearCamber, "deg", camberDisplay),
		rideHeight: axisFromParams(rideParams, "clicks", (p) => ({
			min: p.min,
			max: p.max,
			step: p.step
		})),
		frontWing: axisFromParams(wings.front ? [wings.front] : [], "clicks", (p) => ({
			min: p.min,
			max: p.max,
			step: p.step
		})),
		rearWing: axisFromParams(wings.rear ? [wings.rear] : [], "clicks", (p) => ({
			min: p.min,
			max: p.max,
			step: p.step
		})),
		tyres: tyreChoices,
		compoundMap,
		applied
	};
}
/**
* Compute real-world handling impact telemetry and physical spec readouts for the Setup UI.
* Baseline: ride=50 (0 mm), camber=-1.8 deg, wingFront=1, wingRear=3, compound='SM'.
* Pass the result of describeCarSetup as described so the readout uses the values the car
* will actually take; settings the car does not have then contribute nothing.
*/
function computeHandlingImpact(raw, described) {
	const s = normaliseCarSetup(raw);
	const d = defaultCarSetup();
	let ride = (s.rideLF + s.rideRF + s.rideLR + s.rideRR) / 4;
	let camber = (s.camberLF + s.camberRF) / 2;
	let wingFront = s.wingFront;
	let wingRear = s.wingRear;
	let rideAvailable = true;
	let camberAvailable = true;
	let frontWingAvailable = true;
	let rearWingAvailable = true;
	if (described) {
		rideAvailable = described.rideHeight.available;
		camberAvailable = described.camberFront.available || described.camberRear.available;
		frontWingAvailable = described.frontWing.available;
		rearWingAvailable = described.rearWing.available;
		ride = rideAvailable && described.applied.rideSlider !== null ? described.applied.rideSlider : (d.rideLF + d.rideRF + d.rideLR + d.rideRR) / 4;
		if (camberAvailable) {
			const deg = described.applied.camberFrontDeg ?? described.applied.camberRearDeg;
			if (deg !== null) camber = deg;
		} else camber = -1.8;
		wingFront = frontWingAvailable && described.applied.wingFrontSlider !== null ? described.applied.wingFrontSlider : 1;
		wingRear = rearWingAvailable && described.applied.wingRearSlider !== null ? described.applied.wingRearSlider : 3;
	}
	const rideMm = Math.round((ride - 50) * .4);
	const camberDeg = Number(camber.toFixed(1));
	const tyreBonus = {
		ST: {
			grip: -10,
			speed: 2,
			stab: 2,
			kerb: 8
		},
		SM: {
			grip: 6,
			speed: 0,
			stab: 3,
			kerb: 0
		},
		M: {
			grip: 2,
			speed: 1,
			stab: 2,
			kerb: 2
		},
		H: {
			grip: -5,
			speed: 3,
			stab: 0,
			kerb: 3
		},
		WET: {
			grip: -3,
			speed: -4,
			stab: 6,
			kerb: 5
		}
	};
	const tb = tyreBonus[s.compound] || tyreBonus.SM;
	const rideNorm = (50 - ride) / 30;
	const rideGrip = clamp(rideNorm * 9, -12, 10);
	const rideSpeed = clamp(rideNorm * 4, -7, 5);
	const rideKerb = clamp(-rideNorm * 16, -24, 24);
	const rideStab = clamp(-Math.abs(rideNorm - .1) * 4 + (ride > 55 ? 3 : 0), -10, 6);
	const negCamber = -camberDeg;
	const camberGrip = negCamber <= 3.6 ? clamp((negCamber - 1.5) * 7.5, -14, 15) : clamp(15 - (negCamber - 3.6) * 6, 4, 15);
	const camberSpeed = clamp((1.5 - negCamber) * 1.6, -5, 4);
	const camberStab = negCamber > 3.5 ? -(negCamber - 3.5) * 5 : clamp((negCamber - 1.2) * 2, -6, 5);
	const wfDelta = wingFront - 1;
	const wrDelta = wingRear - 3;
	const aeroGrip = clamp(wfDelta * .9 + wrDelta * 1.1, -6, 22);
	const aeroSpeed = clamp(-(wfDelta * 1.1 + wrDelta * 1.4), -26, 8);
	const aeroBalance = wfDelta - wrDelta * .85;
	const aeroStab = clamp(wrDelta * 1.3 - wfDelta * .9, -16, 18);
	const corneringGrip = Math.round(clamp(54 + tb.grip + rideGrip + camberGrip + aeroGrip, 15, 98));
	const straightSpeed = Math.round(clamp(56 + tb.speed + rideSpeed + camberSpeed + aeroSpeed, 15, 98));
	const stability = Math.round(clamp(56 + tb.stab + rideStab + camberStab + aeroStab, 15, 98));
	const kerbCompliance = Math.round(clamp(54 + tb.kerb + rideKerb, 12, 98));
	let balance = "Balanced";
	if (aeroBalance >= 4 || negCamber >= 3.2 && wrDelta <= -1) balance = "Sharp / Oversteer";
	else if (aeroBalance <= -4) balance = "Understeer";
	else if (Math.abs(aeroBalance) <= 1.5 && Math.abs(rideMm) <= 4) balance = "Neutral";
	const rideLabel = !rideAvailable ? "Not adjustable" : rideMm === 0 ? "Stock (0 mm)" : `${rideMm > 0 ? "+" : ""}${rideMm} mm`;
	const rideNote = !rideAvailable ? "This car has no ride-height adjustment" : rideMm <= -4 ? "Lower CoG & sharper turn-in; firmer over kerbs" : rideMm >= 6 ? "More bump & kerb compliance; slightly higher CoG" : "Balanced street/track ride clearance";
	const camberLabel = !camberAvailable ? "Not adjustable" : `${camberDeg > 0 ? "+" : ""}${camberDeg.toFixed(1)}°`;
	const camberNote = !camberAvailable ? "This car has no camber adjustment" : camberDeg <= -2.4 ? "Stronger mid-corner grip; slightly less braking traction" : camberDeg >= -.8 ? "Better straight-line braking & tyre life; less cornering bite" : "Balanced cornering bite & braking stability";
	const wingFrontLabel = frontWingAvailable ? `${Number(wingFront.toFixed(1))}°` : "Not adjustable";
	const wingRearLabel = rearWingAvailable ? `${Number(wingRear.toFixed(1))}°` : "Not adjustable";
	const aeroNote = !frontWingAvailable && !rearWingAvailable ? "This car has no adjustable wings" : wingFront + wingRear >= 14 ? "High downforce for fast corners; lower top speed" : wingFront + wingRear <= 3 ? "Low-drag trim for higher top speed; lighter aero load" : aeroBalance > 2.5 ? "Front-biased aero: quicker turn-in, livelier rear" : aeroBalance < -2.5 ? "Rear-biased aero: planted rear stability" : "Balanced front/rear aero load";
	const compoundName = described?.applied.tyreName || (TYRE_PRESETS.find((t) => t.id === s.compound) ?? TYRE_PRESETS[1]).name;
	return {
		rideMm: rideAvailable ? rideMm : 0,
		rideLabel,
		rideNote,
		camberDeg,
		camberLabel,
		camberNote,
		wingFrontDeg: frontWingAvailable ? wingFront : 0,
		wingFrontLabel,
		wingRearDeg: rearWingAvailable ? wingRear : 0,
		wingRearLabel,
		aeroNote,
		compoundName,
		corneringGrip,
		straightSpeed,
		stability,
		kerbCompliance,
		balance,
		summary: balance === "Sharp / Oversteer" ? "Agile turn-in with a lively rear on fast entries." : balance === "Understeer" ? "Planted rear stability with calmer front turn-in." : corneringGrip >= 68 && straightSpeed <= 46 ? "High-grip cornering trim trading straight-line speed." : straightSpeed >= 62 && corneringGrip <= 54 ? "Low-drag speed trim with lighter aero load." : "Well-rounded handling balance across corners and straights."
	};
}
// src/renderer/src/components/showroom/viewer.js
var views = {
	Hero: [.81, .164],
	Front: [0, .119],
	Side: [Math.PI / 2, .113],
	Rear: [Math.PI, .128],
	High: [-.64, .51]
};
var furnitureViews = {
	cabinet: .81,
	bench: 2.53,
	racks: -.415,
	lounge: 1.75
};
function mountShowroom(parent, close, options = {}) {
	const root = document.createElement("section");
	root.className = "apx-studio";
	root.setAttribute("aria-label", "APEX trackside showroom");
	root.tabIndex = -1;
	root.innerHTML = `<div class="apx-stage"></div>
 <div class="apx-top"><div class="apx-title"><img alt="APEX"/><div><strong>APEX</strong><span>TRACKSIDE &nbsp; / &nbsp; SHOWROOM</span></div></div></div>
 <button class="apx-nav apx-prev" data-cmd="prev" title="Previous car (←)" aria-label="Previous car">‹</button><button class="apx-nav apx-next" data-cmd="next" title="Next car (→)" aria-label="Next car">›</button>
 <div class="apx-bottom"><div class="apx-details"><div class="apx-cap">DISPLAY &nbsp; / &nbsp; 01</div><div class="apx-car">Trackside Pavilion</div><div class="apx-note" role="status">Drop a car KN5 here.     </div></div></div>
 <div class="apx-drop" hidden>Drop a KN5 with optional DDS skin files</div><div class="apx-toast" role="alert" hidden></div><div class="apx-part-offer" data-part-offer hidden><div class="apx-part-offer-copy"><strong data-part-offer-title>Preview</strong><span data-part-offer-detail></span></div><div class="apx-part-offer-actions"><button type="button" class="apx-hot" data-part-buy>Buy</button><button type="button" data-part-cancel>Keep previous</button></div></div><div class="apx-decal-pop" data-decal-pop hidden><div class="apx-decal-pop-head"><div class="apx-decal-pop-title"><strong data-decal-pop-name></strong><small data-decal-pop-slot></small></div><div class="apx-decal-pop-actions"><button type="button" class="apx-decal-bin" data-decal-remove="" title="Remove decal" aria-label="Remove decal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></button><button type="button" class="apx-decal-pop-close" data-decal-pop-close aria-label="Close">✕</button></div></div><label class="apx-decal-pop-size"><span>Size</span><input type="range" data-decal-pop-size min="55" max="145" step="5" value="100"><output data-decal-pop-size-val>100%</output></label></div>
 <div class="apx-sidebar-wrap" data-sidebar-wrap>
  <button type="button" class="apx-sidebar-toggle" aria-expanded="true" title="Toggle menu (H)" data-cmd="colours">Customise</button>
  <aside class="apx-sidebar apx-colours" data-sidebar aria-label="Showroom settings">
   <div class="apx-sb-head">
    <div class="apx-sb-brand"><strong>Customise</strong><small>SHOWROOM STUDIO</small></div>
    <div class="apx-sb-head-actions">
     <button type="button" class="apx-sb-icon" data-cmd="clean" title="Hide UI (H)" aria-label="Hide UI">◉</button>
     ${close ? "<button type=\"button\" class=\"apx-sb-icon apx-sb-close\" data-cmd=\"exit\" title=\"Close showroom\" aria-label=\"Close showroom\">✕</button>" : ""}
    </div>
   </div>
   <nav class="apx-customise-tabs" aria-label="Showroom sections">
    <button type="button" data-customise="paint" aria-pressed="true">Paint</button>
    <button type="button" data-customise="alloys" aria-pressed="false">Alloys</button>
    <button type="button" data-customise="setup" aria-pressed="false">Setup</button>
    <button type="button" data-customise="decals" aria-pressed="false">Decals</button>
    <button type="button" data-customise="plate" aria-pressed="false">Plate</button>
    <button type="button" data-customise="specs" aria-pressed="false">Specs</button>
    <button type="button" data-customise="view" aria-pressed="false">View</button>
   </nav>
   <div class="apx-sb-body">
    <div data-customise-panel="paint">
     <label>Exterior <input type="color" data-tint="exterior" value="#ffffff" title="Body paint"></label>
     <label>Chassis <input type="color" data-tint="chassis" value="#ffffff" title="Kart and open-wheel chassis"></label>
     <label>Fuel tank <input type="color" data-tint="tank" value="#ffffff" title="Fuel tank"></label>
     <label>Interior <input type="color" data-tint="interior" value="#ffffff" title="Seats / dash"></label>
     <label>Alloys <input type="color" data-tint="alloys" value="#ffffff" title="Wheels"></label>
     <label>Calipers <input type="color" data-tint="calipers" value="#ffffff" title="Brake calipers"></label>
     <label>Trim <input type="color" data-tint="trim" value="#ffffff" title="Plastic / carbon"></label>
     <label>Roll bar <input type="color" data-tint="rollbar" value="#ffffff" title="Roll bar / roll cage"></label>
     <label>Glass <input type="color" data-tint="glass" value="#1a2228" title="Windows"></label>
     <label>Glass opacity <input type="range" data-glass-opacity min="0.35" max="0.92" step="0.05" value="0.78" title="Darkness"></label>
     <label>Skin name <input data-skin-name placeholder="My colour" maxlength="24"></label>
     <div class="apx-sb-btn-row">
      <button type="button" data-cmd="apply-bake" class="apx-hot">Apply to AC</button>
      <button type="button" data-cmd="save-skin">Save as skin</button>
     </div>
     <button type="button" data-cmd="reset-colours" class="apx-sb-ghost">Reset colours</button>
    </div>
    <div data-customise-panel="alloys" hidden>
     <p class="apx-alloy-restricted" data-alloy-restricted role="note" hidden>${ALLOY_RESTRICTED_NOTICE}</p>
     ${alloyMenuHtml()}
    </div>
    <div data-customise-panel="setup" hidden>
     <p class="apx-setup-note" data-setup-status role="status" hidden></p>
     <label>Tyres <select data-setup="compound"><option value="ST">Street</option><option value="SM">Soft / semislick</option><option value="M">Medium</option><option value="H">Hard</option><option value="WET">Wet</option></select></label>
     <small class="apx-setup-note" data-setup-tyre-name hidden></small>
     <div class="apx-setup-group">
      <div class="apx-setup-row"><span>Ride height</span><output data-setup-val="ride">Stock (0 mm)</output></div>
      <input type="range" data-setup="ride" min="20" max="120" step="1" value="50">
      <small class="apx-setup-note" data-setup-note="ride">Balanced street/track ride clearance</small>
     </div>
     <div class="apx-setup-group">
      <div class="apx-setup-row"><span>Wheel camber</span><output data-setup-val="camber">-1.8°</output></div>
      <input type="range" data-setup="camber" min="-5" max="1" step="0.1" value="-1.8">
      <small class="apx-setup-note" data-setup-note="camber">Balanced cornering bite &amp; braking stability</small>
     </div>
     <div class="apx-setup-group">
      <div class="apx-setup-row"><span>Front wing</span><output data-setup-val="wingFront">1°</output></div>
      <input type="range" data-setup="wingFront" min="0" max="20" step="1" value="1">
     </div>
     <div class="apx-setup-group">
      <div class="apx-setup-row"><span>Rear wing</span><output data-setup-val="wingRear">3°</output></div>
      <input type="range" data-setup="wingRear" min="0" max="20" step="1" value="3">
      <small class="apx-setup-note" data-setup-note="aero">Balanced front/rear aero load</small>
     </div>
     <div class="apx-handling-card" data-handling-card>
      <div class="apx-handling-head"><span>Handling Impact</span><em data-handling="balance">Balanced</em></div>
      <div class="apx-handling-stat"><span>Cornering Grip</span><div class="apx-bar"><i data-handling-bar="corneringGrip" style="width:60%"></i></div><b data-handling-num="corneringGrip">60</b></div>
      <div class="apx-handling-stat"><span>Straight Speed</span><div class="apx-bar"><i data-handling-bar="straightSpeed" style="width:56%"></i></div><b data-handling-num="straightSpeed">56</b></div>
      <div class="apx-handling-stat"><span>Stability</span><div class="apx-bar"><i data-handling-bar="stability" style="width:59%"></i></div><b data-handling-num="stability">59</b></div>
      <div class="apx-handling-stat"><span>Kerb Compliance</span><div class="apx-bar"><i data-handling-bar="kerbCompliance" style="width:54%"></i></div><b data-handling-num="kerbCompliance">54</b></div>
      <p class="apx-handling-summary" data-handling="summary">Well-rounded handling balance across corners and straights.</p>
     </div>
     <button type="button" data-setup-save class="apx-hot">Save setup</button>
    </div>
    <div data-customise-panel="decals" hidden>
     <p class="apx-decal-hint">Pick a decal &amp; click an orange marker. A decal you have not bought stays as a preview until you pay.</p>
     <div class="apx-decal-mounted" data-decal-mounted hidden></div>
     <label class="apx-decal-size"><span>Decal size</span><input type="range" data-decal-size min="55" max="145" step="5" value="100"><output data-decal-size-val>100%</output></label>
     <div class="apx-decal-grid">${DECALS.map((d) => `<button type="button" data-decal="${d.id}" title="${d.name} · ${decalPriceLabel(d.id)}"><img src="${d.src}" alt="${d.name}"><span>${d.name}</span><em class="apx-decal-price" data-decal-price="${d.id}">${decalPriceLabel(d.id)}</em></button>`).join("")}</div>
     <button type="button" data-decal-clear class="apx-sb-ghost">Clear decals</button>
    </div>
    <div data-customise-panel="plate" class="apx-plate" hidden>
     <label>Text <input data-plate="text" maxlength="12" placeholder="ABC 123" value="APEX"></label>
     <label>Style <select data-plate="style"><option value="eu">European</option><option value="us">US</option><option value="jp">Japanese</option><option value="plain">Plain</option></select></label>
     <label>Background <input type="color" data-plate="bg" value="#ffffff"></label>
     <label>Text colour <input type="color" data-plate="fg" value="#000000"></label>
     <div class="apx-sb-btn-row">
      <button type="button" data-plate="apply">Preview plate</button>
      <button type="button" data-plate="install" class="apx-hot">Install to AC</button>
     </div>
    </div>
    <div data-customise-panel="specs" class="apx-specs" hidden>
     <dl></dl>
     ${options.purchase ? `<button data-cmd="buy" class="apx-buy" ${options.purchase.disabled ? "disabled" : ""}>${options.purchase.label}</button>` : ""}
    </div>
    <div data-customise-panel="view" hidden>
     <div class="apx-view-sec">
      <span class="apx-view-label">Livery / Skin</span>
      <select aria-label="Skin" hidden></select>
     </div>
     <div class="apx-view-sec">
      <span class="apx-view-label">Camera Angle</span>
      <div class="apx-strip apx-cam-grid">${Object.keys(views).map((v) => `<button type="button" data-cmd="${v}">${v}</button>`).join("")}</div>
      <button type="button" data-cmd="spin" aria-pressed="false" class="apx-sb-full">Orbit camera</button>
     </div>
     <div class="apx-view-sec">
      <span class="apx-view-label">Showroom &amp; Tools</span>
      <div class="apx-view-tools">
       <button type="button" data-cmd="shop" class="apx-hot" aria-expanded="false">Room</button>
       <button type="button" data-cmd="library" aria-expanded="false">Library</button>
       <button type="button" data-cmd="photo" hidden>Photo</button>
       <button type="button" data-cmd="open">＋ Open KN5</button>
       <button type="button" data-cmd="folder">Car folder</button>
       <button type="button" data-cmd="shot" title="Save 3840 × 2160 PNG">4K PNG</button>
      </div>
     </div>
    </div>
   </div>
  </aside>
 </div>
 <input type="file" accept=".kn5,.dds,.png" multiple hidden data-files><input type="file" webkitdirectory multiple hidden data-dir>
 <button class="apx-show" data-cmd="clean" hidden>Show UI</button>`;
	parent.appendChild(root);
	root.focus();
	const $ = (q) => root.querySelector(q);
	$("img").src = apex_default;
	const stage = $(".apx-stage"), note = $(".apx-note"), sel = $("select[aria-label=Skin]"), toast = $(".apx-toast"), drop = $(".apx-drop");
	const ctl = new AbortController();
	const listen = (el, ev, fn) => el.addEventListener(ev, fn, { signal: ctl.signal });
	let msgTimer;
	function message(txt, error = false) {
		clearTimeout(msgTimer);
		clearTimeout(decalSyncTimer);
		toast.textContent = txt;
		toast.hidden = false;
		toast.classList.toggle("apx-error", error);
		msgTimer = setTimeout(() => toast.hidden = true, error ? 1e4 : 3200);
	}
	let renderer;
	try {
		renderer = new WebGLRenderer({
			antialias: true,
			alpha: false,
			powerPreference: "high-performance",
			preserveDrawingBuffer: false
		});
	} catch (e) {
		stage.textContent = "WebGL 2 is unavailable. Enable hardware acceleration and reopen the showroom.";
		if (close) listen($("[data-cmd=\"exit\"]"), "click", close);
		return () => {
			ctl.abort();
			root.remove();
		};
	}
	renderer.outputColorSpace = SRGBColorSpace;
	renderer.toneMapping = 4;
	renderer.toneMappingExposure = 1.06;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = 1;
	renderer.shadowMap.autoUpdate = false;
	renderer.shadowMap.needsUpdate = true;
	stage.appendChild(renderer.domElement);
	const scene = new Scene(), camera = new PerspectiveCamera(32, 1, .044, 95);
	camera.position.set(4, 1.9, 5);
	const controls = new OrbitControls(camera, renderer.domElement);
	controls.enablePan = false;
	controls.enableDamping = true;
	controls.dampingFactor = .095;
	controls.autoRotateSpeed = .56;
	controls.minDistance = 1.15;
	controls.maxDistance = 8.53;
	controls.maxPolarAngle = 1.565;
	controls.minPolarAngle = 1.18;
	let dead = false, queued = 0, dirty = true, car = null, shade = null, loading = false, capturing = false, active = "Hero", dim = new Vector3(2, 1.52, 4.35), chosen = null, hidden = false;
	function update() {
		if (dead || capturing || queued) return;
		queued = requestAnimationFrame(tick);
	}
	function draw() {
		dirty = true;
		update();
		updateDecalPopPos();
	}
	let pickedDecal = null, snapGroup = null, placed = [], decalScale = 1, activeDecalSnap = null;
	let sidebarOpen = true;
	const decalPop = root.querySelector("[data-decal-pop]");
	const sidebarWrap = root.querySelector("[data-sidebar-wrap]");
	const sidebarToggleBtn = root.querySelector(".apx-sidebar-toggle");
	function setSidebarOpen(next) {
		sidebarOpen = !!next;
		root.classList.toggle("apx-sidebar-open", sidebarOpen);
		root.classList.toggle("apx-sidebar-collapsed", !sidebarOpen);
		if (sidebarWrap) sidebarWrap.classList.toggle("is-collapsed", !sidebarOpen);
		if (sidebarToggleBtn) sidebarToggleBtn.setAttribute("aria-expanded", String(sidebarOpen));
	}
	function activateSidebarTab(tabId, { open = true } = {}) {
		if (open) setSidebarOpen(true);
		for (const b of root.querySelectorAll("[data-customise]")) b.setAttribute("aria-pressed", String(b.dataset.customise === tabId));
		for (const p of root.querySelectorAll("[data-customise-panel]")) p.hidden = p.dataset.customisePanel !== tabId;
		root.querySelector(".apx-colours")?.classList.toggle("apx-alloys-wide", tabId === "alloys");
		if (tabId === "alloys") {
			showAlloyBrand(null);
			if (!alloysAllowed && car && selectedAlloy !== "stock") {
				clearCustomAlloys(car);
				selectedAlloy = "stock";
				setAlloyButtons("stock");
			}
		}
		if (tabId === "decals") showSnaps();
		else clearSnaps();
	}
	setSidebarOpen(true);
	function tick() {
		queued = 0;
		if (dead || capturing) return;
		const moved = controls.update();
		if (dirty || moved || controls.autoRotate) {
			renderer.render(scene, camera);
			dirty = false;
		}
		if (moved || controls.autoRotate) update();
	}
	const env = pavilion(scene, renderer, draw);
	env.ready.then((ok) => {
		if (!dead && !ok) message("Some pavilion maps failed to load.", true);
	}).catch((e) => {
		if (!dead) message(e.message, true);
	});
	function sized() {
		const w = Math.max(2, stage.clientWidth), h = Math.max(2, stage.clientHeight);
		renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, 3840 / w, 2160 / h));
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
		if (active) go(active);
		else draw();
	}
	function spin(on) {
		controls.autoRotate = on;
		$("[data-cmd=\"spin\"]").setAttribute("aria-pressed", String(on));
		if (on) {
			active = "";
			pressed();
		}
		draw();
	}
	function pressed() {
		for (const b of root.querySelectorAll(".apx-strip button")) b.setAttribute("aria-pressed", String(b.dataset.cmd === active));
	}
	function go(v) {
		spin(false);
		active = v;
		pressed();
		const furnishing = v in furnitureViews;
		const [az, alt] = furnishing ? [furnitureViews[v], .105] : views[v], aspect = camera.aspect;
		const width = dim.x * Math.abs(Math.cos(az)) + dim.z * Math.abs(Math.sin(az));
		const depth = dim.z * Math.abs(Math.cos(az)) + dim.x * Math.abs(Math.sin(az));
		const gap = Math.max(5.12, Math.min(8.3, (width + .5) / (.84 * aspect) + depth * .39 + 1.31, 7.68));
		const targetY = MathUtils.clamp(dim.y * .45, .58, 1.09);
		const dist = furnishing ? 7.15 : car ? gap : 7.25;
		camera.fov = furnishing ? Math.min(83, Math.max(33, 54 / Math.max(.5, aspect))) : MathUtils.clamp(2 * Math.atan(Math.max(width * 1.28 / Math.max(aspect, .26), (dim.y + Math.sin(alt) * depth) * 1.52) / (2 * (dist - .59))) * 180 / Math.PI, car ? 29 : 35, 80);
		camera.updateProjectionMatrix();
		controls.target.set(0, targetY, 0);
		const elev = Math.min(alt, Math.asin(Math.min(.99, (3.61 - targetY) / dist)));
		camera.position.set(dist * Math.sin(az) * Math.cos(elev), targetY + dist * Math.sin(elev), dist * Math.cos(az) * Math.cos(elev));
		controls.minPolarAngle = Math.acos(Math.min(.97, (3.68 - targetY) / controls.maxDistance));
		controls.update();
		draw();
	}
	controls.addEventListener("start", () => {
		spin(false);
		active = "";
		pressed();
	});
	controls.addEventListener("change", draw);
	const ro = new ResizeObserver(sized);
	ro.observe(stage);
	sized();
	function release() {
		for (const o of [car, shade]) if (o) {
			scene.remove(o);
			disposeTree(o);
		}
		car = null;
		shade = null;
	}
	function setBusy(v) {
		loading = v;
		root.classList.toggle("apx-loading", v);
		for (const b of root.querySelectorAll("[data-cmd=\"open\"],[data-cmd=\"folder\"],[data-cmd=\"shot\"],select")) b.disabled = v;
	}
	let setupProfile = null, setupProfileState = "none", setupProfileSeq = 0, setupProfilePath = null;
	let selectedAlloy = "stock", alloysAllowed = true, committedAlloy = "stock", partOffer = null, decalHold = null, partBuying = false;
	const shop = openShop(root, env, options.profile, go, message);
	const collectionView = collection(root, options, {
		busy: setBusy,
		blocked: () => capturing,
		message,
		specs: (info) => {
			const p = root.querySelector(".apx-specs");
			const dl = p.querySelector("dl");
			const rows = [
				["Name", info.name],
				["Brand", info.brand],
				["Year", info.year],
				["Class", info.class],
				["Country", info.country],
				["Power", info.bhp ? info.bhp + " bhp" : ""],
				["Weight", info.weight ? info.weight + " kg" : ""],
				["Torque", info.torque ? info.torque + " Nm" : ""]
			].filter(([, v]) => v);
			dl.innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
			p.hidden = !rows.length;
		},
		clear() {
			partOffer = null;
			decalHold = null;
			committedAlloy = "stock";
			hidePartOffer();
			release();
			chosen = null;
			setupProfileSeq++;
			setupProfile = null;
			setupProfileState = "none";
			setupProfilePath = null;
			resetSetupControls();
			updateSetupImpactUI();
			delete root.dataset.loaded;
			delete root.dataset.triangles;
			toast.hidden = true;
			renderer.shadowMap.needsUpdate = true;
			draw();
		},
		async mount(buffer, tex, name, key, stale) {
			tex instanceof Map && new Map([...tex].map(([k, v]) => [String(k).toLowerCase(), v]));
			const obj = await loadKn5(buffer, tex);
			if (stale()) {
				disposeTree(obj);
				return;
			}
const size=new Box3().setFromObject(obj,true).getSize(new Vector3());if(size.x>80||size.z>80||size.y>30){disposeTree(obj);throw new Error("Not a car")}let f=Math.min(1,6/size.x,7.15/size.z,3.78/size.y);if(f<1)obj.scale.setScalar(f),obj.updateMatrixWorld(true),size.multiplyScalar(f);
			invalidateTintParts();
			partOffer = null;
			decalHold = null;
			committedAlloy = "stock";
			hidePartOffer();
			release();
			car = obj;
			dim = size;
			shade = contactShade(car);
			scene.add(car, shade);
			renderer.shadowMap.needsUpdate = true;
			chosen = { name };
			window.__apexShowroomUid = (window.__apexCarPath || "").split(/[\\/]/).pop() || name.replace(/\.kn5$/i, "");
			const info = obj.userData.kn5;
			note.textContent = "KN5 v" + info.version + "  /  " + info.triangles.toLocaleString("en-US") + " triangles  /  " + (key ? key.replaceAll("_", " ") + " · " + info.skinTextures.length + " skin maps" : "Embedded paint");
			note.title = obj.userData.note;
			if (info.warnings.length) message(info.warnings.length + " material notices. Hover over the details to review.", true);
			root.dataset.loaded = "true";
			root.dataset.triangles = String(info.triangles);
			go(active || "Hero");
			refreshAlloyEligibility();
			loadCustom();
			syncCustomise();
		}
	});
	const openFiles = collectionView.add;
	for (const input of root.querySelectorAll("input[type=file]")) listen(input, "change", () => {
		openFiles(input.files);
		input.value = "";
	});
	for (const ev of [
		"dragenter",
		"dragover",
		"dragleave",
		"drop"
	]) listen(root, ev, (e) => {
		e.preventDefault();
		if (ev === "drop") {
			drop.hidden = true;
			openFiles(e.dataTransfer.files);
		} else if (ev !== "dragleave") drop.hidden = false;
		else if (!root.contains(e.relatedTarget)) drop.hidden = true;
	});
	function hide() {
		if (shop.visible) shop.close();
		hidden = !hidden;
		root.classList.toggle("apx-hidden", hidden);
		$(".apx-show").hidden = !hidden;
	}
	async function plateSpec() {
		const uid = window.__apexShowroomUid || chosen?.name || "";
		const path = window.__apexCarPath || "";
		const skin = window.__apexCarSkin || "";
		try {
			const info = await window.apex?.career?.skinPlateInfo?.(uid, !!window.__apexShowroomInstalled, path, skin);
			if (info?.width && info?.height) return info;
		} catch {}
		return {
			diffuse: "Plate_D.dds",
			normals: "Plate_NM.dds",
			width: 1024,
			height: 256
		};
	}
	async function makePlateTexture() {
		const spec = await plateSpec();
		const canvas = await drawPlateCanvas({
			text: root.querySelector("[data-plate=text]").value,
			style: root.querySelector("[data-plate=style]").value,
			bg: root.querySelector("[data-plate=bg]").value,
			fg: root.querySelector("[data-plate=fg]").value,
			width: spec.width,
			height: spec.height
		});
		const tex = new CanvasTexture(canvas);
		tex.colorSpace = SRGBColorSpace;
		tex.needsUpdate = true;
		tex.flipY = false;
		tex.wrapS = tex.wrapT = RepeatWrapping;
		tex.userData.spec = spec;
		return tex;
	}
	async function writeToSkin(filename, dataUrl) {
		if (!window.apex?.career?.writeSkinTexture) return false;
		try {
			const uid = window.__apexShowroomUid || chosen?.name || "";
			const path = window.__apexCarPath || "";
			const skin = window.__apexCarSkin || "";
			return !!await window.apex.career.writeSkinTexture(uid, !!window.__apexShowroomInstalled, filename, dataUrl, path, skin);
		} catch {
			return false;
		}
	}
	async function applyPlate() {
		if (!car) return message("Load a car first", true);
		const tex = await makePlateTexture();
		let hit = 0;
		car.traverse((o) => {
			if (!o.isMesh || !o.material) return;
			if (classifyPart(o) === "plate") {
				o.material.map = tex;
				o.material.color.set(0xffffff);
				o.material.needsUpdate = true;
				hit++;
			}
		});
		draw();
		const spec = tex.userData.spec || await plateSpec();
		const diffuse = canvasRGBA(tex.image);
		const wroteD = await writeToSkin(spec.diffuse, ddsDataUrl(diffuse.data, diffuse.width, diffuse.height));
		const nmPix = canvasRGBA(plateNormalCanvas(tex.image));
		const wroteN = await writeToSkin(spec.normals, ddsDataUrl(nmPix.data, nmPix.width, nmPix.height));
		const wrote = wroteD && wroteN;
		message(hit ? wrote ? "Plate text written to " + spec.diffuse + " and " + spec.normals : "Plate shown in showroom — AC write failed (path missing or folder not writable)" : "No plate material found", !hit || !wrote);
		await capturePreview();
		saveCustom();
	}
	async function previewPlate() {
		if (!car) return;
		const tex = await makePlateTexture();
		car.traverse((o) => {
			if (!o.isMesh || !o.material) return;
			if (classifyPart(o) === "plate") {
				o.material.map = tex;
				o.material.color.set(0xffffff);
				o.material.needsUpdate = true;
			}
		});
		draw();
	}
	function computeAlloyEligibility() {
		if (!window.__apexAlloyLocal && typeof window.__apexAlloyAllowed === "boolean") return window.__apexAlloyAllowed;
		const folder = (window.__apexAlloyLocal ? "" : window.__apexCarPath || "").split(/[\\/]/).filter(Boolean).pop() || "";
		const name = chosen?.name || "";
		try {
			return isAlloyCustomisationAllowed({
				folder: folder || name,
				name
			});
		} catch {
			return true;
		}
	}
	function refreshAlloyEligibility() {
		alloysAllowed = computeAlloyEligibility();
		root.querySelector("[data-customise-panel=\"alloys\"]")?.classList.toggle("apx-alloy-locked", !alloysAllowed);
		const notice = root.querySelector("[data-alloy-restricted]");
		if (notice) notice.hidden = alloysAllowed;
		const tint = root.querySelector("[data-tint=alloys]");
		if (tint) {
			tint.disabled = !alloysAllowed;
			const lab = tint.closest("label");
			if (lab) lab.hidden = !alloysAllowed;
		}
		if (!alloysAllowed) {
			if (car) clearCustomAlloys(car);
			invalidateTintParts();
			selectedAlloy = "stock";
			setAlloyButtons("stock");
			showAlloyBrand(null);
		}
	}
	function setAlloyButtons(id) {
		for (const b of root.querySelectorAll("[data-alloy]")) b.setAttribute("aria-pressed", String(b.dataset.alloy === id));
		const entry = findAlloy(id);
		for (const t of root.querySelectorAll("[data-alloy-brand]")) {
			const brand = ALLOY_BRANDS.find((x) => x.id === t.dataset.alloyBrand);
			t.setAttribute("aria-pressed", String(!!brand && entry.id !== "stock" && brand.match.includes(entry.brand)));
		}
	}
	function showAlloyBrand(brandId) {
		const brands = root.querySelector("[data-alloy-brands]"), view = root.querySelector("[data-alloy-brandview]"), stock = root.querySelector("[data-alloy-stock]");
		if (!brands || !view) return;
		const brand = ALLOY_BRANDS.find((x) => x.id === brandId);
		brand && brand.id;
		if (!brand) {
			view.hidden = true;
			brands.hidden = false;
			if (stock) stock.hidden = false;
			refreshPartPrices();
			return;
		}
		const list = view.querySelector("[data-alloy-brandlist]");
		list.innerHTML = alloyBrandListHtml(brand.id);
		const logo = view.querySelector("[data-alloy-brandhead-logo]");
		if (logo) {
			logo.src = brand.logo;
			logo.alt = brand.name + " logo";
		}
		const nm = view.querySelector("[data-alloy-brandhead-name]");
		if (nm) nm.textContent = brand.name;
		brands.hidden = true;
		if (stock) stock.hidden = true;
		view.hidden = false;
		setAlloyButtons(selectedAlloy);
		refreshPartPrices();
	}
	function readOwned() {
		try {
			const p = options.profile?.readParts?.();
			if (p && typeof p === "object") return {
				balance: Number(p.balance) || 0,
				alloys: Array.isArray(p.alloys) ? p.alloys : [],
				decals: Array.isArray(p.decals) ? p.decals : [],
				open: p.open === true,
				reason: typeof p.reason === "string" ? p.reason : ""
			};
		} catch {}
		return { balance: 0, alloys: [], decals: [], open: false, reason: "Open a career with a garage to buy" };
	}
	function ownsAlloy(id) {
		if (!id || id === "stock") return true;
		const entry = findAlloy(id);
		if (!entry || entry.id === "stock" || !(entry.price > 0)) return true;
		return partOwned(readOwned().alloys, id);
	}
	function ownsDecal(id) {
		return ownsDecalId(id, readOwned().decals);
	}
	function alloyToSave() {
		const owned = readOwned();
		if (!owned.open) return partOffer?.kind === "alloy" ? committedAlloy || "stock" : selectedAlloy || "stock";
		return persistedAlloyId(selectedAlloy, committedAlloy, owned.alloys, (id) => findAlloy(id)?.price || 0);
	}
	function decalRows() {
		const owned = readOwned();
		if (!owned.open) {
			const previewSnap = partOffer?.kind === "decal" ? decalHold?.previewSnap : null;
			const rows = placed.filter((p) => p && p.snap !== previewSnap).map((p) => ({
				id: p.id,
				snap: p.snap,
				scale: p.scale || 1
			}));
			const prev = previewSnap ? decalHold?.prev : null;
			if (prev && !rows.some((r) => r.snap === prev.snap)) rows.push({
				id: prev.id,
				snap: prev.snap,
				scale: prev.scale || 1
			});
			return rows;
		}
		return persistedDecalRows(placed, owned.decals, decalHold);
	}
	function hidePartOffer() {
		const bar = root.querySelector("[data-part-offer]");
		if (bar) bar.hidden = true;
	}
	function refreshPartPrices() {
		const owned = readOwned();
		for (const b of root.querySelectorAll("[data-alloy]")) {
			const id = b.dataset.alloy;
			const priceEl = b.querySelector(".apx-alloy-price");
			if (!priceEl || !id) continue;
			const entry = findAlloy(id);
			const ownedAlloy = !entry || entry.id === "stock" || !(entry.price > 0) || partOwned(owned.alloys, id);
			priceEl.textContent = ownedAlloy && entry && entry.price > 0 ? "Owned" : (entry?.priceLabel || "Free");
			priceEl.classList.toggle("is-owned", priceEl.textContent === "Owned");
		}
		for (const b of root.querySelectorAll("[data-decal-price]")) {
			const id = b.dataset.decalPrice;
			const ownedDecal = ownsDecalId(id, owned.decals);
			b.textContent = ownedDecal ? "Owned" : decalPriceLabel(id);
			b.classList.toggle("is-owned", ownedDecal);
		}
	}
	function showPartOffer(offer) {
		partOffer = offer;
		const bar = root.querySelector("[data-part-offer]");
		if (!bar) return;
		const owned = readOwned();
		const short = !owned.open ? (owned.reason || "Open a career with a garage to buy") : owned.balance < offer.price ? "Need " + (offer.price - owned.balance).toLocaleString("en-GB") + " more AC¢" : "Preview on the car";
		const title = bar.querySelector("[data-part-offer-title]");
		const detail = bar.querySelector("[data-part-offer-detail]");
		if (title) title.textContent = offer.name;
		if (detail) detail.textContent = (offer.label || "") + " · " + short;
		const buy = bar.querySelector("[data-part-buy]");
		if (buy) {
			buy.disabled = !owned.open || owned.balance < offer.price;
			buy.textContent = owned.open && owned.balance >= offer.price ? "Buy · " + offer.label : "Buy";
		}
		const cancel = bar.querySelector("[data-part-cancel]");
		if (cancel) cancel.textContent = offer.kind === "alloy" ? "Keep previous" : "Remove preview";
		bar.hidden = false;
	}
	async function revertOffer(announce = true) {
		const offer = partOffer;
		if (!offer || partBuying) return;
		partOffer = null;
		const hold = decalHold;
		decalHold = null;
		hidePartOffer();
		if (offer.kind === "alloy") await selectAlloy(committedAlloy || "stock", { silent: true, save: false });
		else if (hold?.prev) addDecal(hold.prev.id, hold.prev.snap, hold.prev.scale, { save: false });
		else if (hold?.previewSnap) removeDecal(hold.previewSnap, { save: false, silent: true });
		if (announce) message(offer.kind === "alloy" ? "Kept the previous wheels" : "Preview removed");
	}
	async function acceptOffer() {
		const offer = partOffer;
		if (!offer || partBuying) return;
		const owned = readOwned();
		if (!owned.open) {
			message(owned.reason || "Open a saved career with a garage to buy this.", true);
			showPartOffer(offer);
			return;
		}
		if (owned.balance < offer.price) {
			message("Not enough Apex coins. Need " + (offer.price - owned.balance).toLocaleString("en-GB") + " more.", true);
			showPartOffer(offer);
			return;
		}
		const buy = options.profile?.buyPart;
		if (typeof buy !== "function") {
			message(owned.reason || "Open a saved career with a garage to buy this.", true);
			return;
		}
		partBuying = true;
		try {
			await buy(offer.kind, offer.id, offer.price, offer.kind === "alloy" ? "Showroom alloys: " + offer.name : "Showroom decal: " + offer.name);
			partOffer = null;
			decalHold = null;
			hidePartOffer();
			if (offer.kind === "alloy") {
				committedAlloy = offer.id;
				await selectAlloy(offer.id, { silent: true, save: true });
			} else saveDecals();
			refreshPartPrices();
			message("Bought " + offer.name + " for " + offer.label);
		} catch (err) {
			if (!err?.quiet) message(err?.message || "Could not complete the purchase.", true);
			if (partOffer) showPartOffer(partOffer);
		} finally {
			partBuying = false;
		}
	}
	async function previewAlloy(id) {
		if (!alloysAllowed && id !== "stock") {
			message(ALLOY_RESTRICTED_NOTICE, true);
			return;
		}
		if (ownsAlloy(id)) {
			if (partOffer) await revertOffer(false);
			await selectAlloy(id, { save: true });
			return;
		}
		if (partOffer?.kind === "decal") await revertOffer(false);
		const entry = findAlloy(id);
		if (partOffer?.kind === "alloy" && partOffer.id === entry.id) return;
		const ok = await selectAlloy(entry.id, { silent: true, save: false });
		if (!ok) {
			partOffer = null;
			hidePartOffer();
			await selectAlloy(committedAlloy || "stock", { silent: true, save: false });
			message("Could not preview " + entry.name, true);
			return;
		}
		showPartOffer({
			kind: "alloy",
			id: entry.id,
			price: entry.price,
			name: entry.name,
			label: entry.priceLabel || entry.price.toLocaleString("en-GB") + " AC¢"
		});
		message("Preview only — buy " + entry.name + " or keep the previous wheels.");
	}
	async function selectAlloy(id, { silent = false, save = true } = {}) {
		if (!alloysAllowed && id !== "stock") {
			if (!silent) message(ALLOY_RESTRICTED_NOTICE, true);
			return false;
		}
		const entry = findAlloy(id);
		selectedAlloy = entry.id;
		setAlloyButtons(selectedAlloy);
		if (!car) return false;
		try {
			const tint = root.querySelector("[data-tint=alloys]")?.value || "#ffffff";
			const res = await applyCustomAlloy(car, selectedAlloy, { tintColor: tint });
			invalidateTintParts();
			draw();
			if (save) {
				if (ownsAlloy(selectedAlloy)) committedAlloy = selectedAlloy;
				saveCustom();
				const uid = window.__apexShowroomUid || chosen?.name || "";
				const path = window.__apexCarPath || "";
				const skin = window.__apexCarSkin || "";
				try {
					window.apex?.career?.applyCustomSkin?.(uid, !!window.__apexShowroomInstalled, customSpec(), path, skin)?.catch?.(() => {});
				} catch {}
			}
			if (!silent) {
				if (selectedAlloy === "stock") message("Restored stock alloys");
				else if (res.applied) message("Fitted " + entry.name + " (" + res.applied + " wheels)");
				else message("No wheel nodes found on this car", true);
			}
			return true;
		} catch (err) {
			if (!silent) message("Could not load " + entry.name + ": " + (err?.message || err), true);
			return false;
		}
	}
	function customKey() {
		return "apex-custom-" + ((window.__apexCarPath || chosen?.name || "unknown") + "|" + (window.__apexCarSkin || ""));
	}
	function saveCustom() {
		if (!chosen) return;
		const data = {
			plate: {
				text: root.querySelector("[data-plate=text]").value,
				style: root.querySelector("[data-plate=style]").value,
				bg: root.querySelector("[data-plate=bg]").value,
				fg: root.querySelector("[data-plate=fg]").value
			},
			tints: {},
			alloy: alloysAllowed ? alloyToSave() : "stock",
			decals: decalRows(),
			glassOpacity: root.querySelector("[data-glass-opacity]")?.value || "0.78"
		};
		for (const t of root.querySelectorAll("[data-tint]")) data.tints[t.dataset.tint] = t.value;
		try {
			localStorage.setItem(customKey(), JSON.stringify(data));
			if (data.tints.exterior) localStorage.setItem("apex-ext-" + (chosen.name || ""), data.tints.exterior);
			stashPreview();
		} catch {}
		persistCustom(customSpec());
	}
	function customSpec() {
		const data = {
			plate: {
				text: root.querySelector("[data-plate=text]")?.value || "",
				style: root.querySelector("[data-plate=style]")?.value || "eu",
				bg: root.querySelector("[data-plate=bg]")?.value || "#ffffff",
				fg: root.querySelector("[data-plate=fg]")?.value || "#000000"
			},
			tints: {},
			alloy: alloysAllowed ? alloyToSave() : "stock",
			decals: decalRows(),
			maps: {}
		};
		for (const t of root.querySelectorAll("[data-tint]")) data.tints[t.dataset.tint] = t.value;
		if (car) for (const cat of [
			"exterior",
			"chassis",
			"tank",
			"interior",
			"alloys",
			"calipers",
			"trim",
			"rollbar",
			"glass"
		]) data.maps[cat] = categoryMaps(car, cat);
		return data;
	}
	async function persistCustom(data) {
		const uid = window.__apexShowroomUid || chosen?.name || "";
		const path = window.__apexCarPath || "";
		const skin = window.__apexCarSkin || "";
		try {
			await window.apex?.career?.saveCustomSkin?.(uid, !!window.__apexShowroomInstalled, data || customSpec(), path, skin);
		} catch {}
	}
	function previewKeys() {
		const keys = /* @__PURE__ */ new Set();
		if (chosen?.name) keys.add(chosen.name);
		if (window.__apexShowroomUid) keys.add(window.__apexShowroomUid);
		const folder = (window.__apexCarPath || "").split(/[\\/]/).pop();
		if (folder) keys.add(folder);
		return [...keys];
	}
	function stashPreview() {
		if (!car || !renderer || !chosen) return "";
		try {
			renderer.render(scene, camera);
			const canvas = document.createElement("canvas");
			canvas.width = 640;
			canvas.height = 360;
			canvas.getContext("2d").drawImage(renderer.domElement, 0, 0, canvas.width, canvas.height);
			const url = canvas.toDataURL("image/jpeg", .82);
			const png = canvas.toDataURL("image/png");
			for (const key of previewKeys()) localStorage.setItem("apex-preview-" + key, url);
			return {
				url,
				png
			};
		} catch {
			return null;
		}
	}
	async function capturePreview() {
		const shot = stashPreview();
		if (!shot) return;
		try {
			const wrote = await writeToSkin("preview.jpg", shot.url);
			await writeToSkin("livery.png", shot.png);
			window.dispatchEvent(new CustomEvent("apex:skin-updated", { detail: {
				path: window.__apexCarPath || "",
				skin: window.__apexCarSkin || "",
				preview: shot.url,
				wrote
			} }));
		} catch {}
	}
	async function loadCustom() {
		if (!chosen || !car) return;
		selectedAlloy = "stock";
		committedAlloy = "stock";
		setAlloyButtons("stock");
		try {
			const raw = localStorage.getItem(customKey());
			if (!raw) return;
			const data = JSON.parse(raw);
			if (data.plate) {
				root.querySelector("[data-plate=text]").value = data.plate.text || "";
				root.querySelector("[data-plate=style]").value = data.plate.style || "eu";
				root.querySelector("[data-plate=bg]").value = data.plate.bg || "#ffffff";
				root.querySelector("[data-plate=fg]").value = data.plate.fg || "#000000";
				await previewPlate();
			}
			if (data.glassOpacity) {
				const op = root.querySelector("[data-glass-opacity]");
				if (op) op.value = data.glassOpacity;
			}
			if (data.tints) {
				for (const cat of [
					"exterior",
					"chassis",
					"tank",
					"interior",
					"alloys",
					"calipers",
					"trim",
					"rollbar",
					"glass"
				]) {
					const v = data.tints[cat];
					if (!v) continue;
					const el = root.querySelector(`[data-tint=${cat}]`);
					if (el) el.value = v;
					applyTint(cat, v);
				}
				draw();
			}
			if (data.alloy && data.alloy !== "stock" && alloysAllowed && ownsAlloy(data.alloy)) {
				committedAlloy = data.alloy;
				await selectAlloy(data.alloy, {
					silent: true,
					save: false
				});
			}
		} catch {}
	}
	root.querySelector("[data-plate=apply]").onclick = applyPlate;
	root.querySelector("[data-plate=install]").onclick = async () => {
		if (!car || !chosen) return message("Load a car first", true);
		const tex = await makePlateTexture();
		const canvas = tex.image;
		const spec = tex.userData.spec || await plateSpec();
		const diffuse = canvasRGBA(canvas);
		car.traverse((o) => {
			if (!o.isMesh || !o.material) return;
			if (classifyPart(o) === "plate") {
				o.material.map = tex;
				o.material.color.set(0xffffff);
				o.material.needsUpdate = true;
			}
		});
		draw();
		const wroteD = await writeToSkin(spec.diffuse, ddsDataUrl(diffuse.data, diffuse.width, diffuse.height));
		const nmPix = canvasRGBA(plateNormalCanvas(canvas));
		const wroteN = await writeToSkin(spec.normals, ddsDataUrl(nmPix.data, nmPix.width, nmPix.height));
		message(wroteD && wroteN ? "Wrote " + spec.diffuse + " and " + spec.normals + " into the AC skin folder" : "Could not write the plate DDS files", !(wroteD && wroteN));
		await capturePreview();
		saveCustom();
	};
	const TINT_PARS = `uniform float apexTintOn;
uniform float apexTintLogo;
uniform float apexTintFloor;
uniform vec3 apexTint;
vec3 apexLinToSrgb(vec3 c){c=max(c,vec3(0.0));return mix(c*12.92,1.055*pow(c,vec3(1.0/2.4))-0.055,step(vec3(0.0031308),c));}
vec3 apexSrgbToLin(vec3 c){c=max(c,vec3(0.0));return mix(c/12.92,pow((c+0.055)/1.055,vec3(2.4)),step(vec3(0.04045),c));}
`;
	const TINT_APPLY = `#include <map_fragment>
if(apexTintOn>0.5){
 vec3 apexS=apexLinToSrgb(diffuseColor.rgb);
 float apexLum=dot(apexS,vec3(0.299,0.587,0.114));
 float apexShade=clamp(apexLum/(180.0/255.0),apexTintFloor,1.0);
 vec3 apexOut=apexTint*apexShade;
 if(apexTintLogo>0.5){
  float apexChroma=max(max(apexS.r,apexS.g),apexS.b)-min(min(apexS.r,apexS.g),apexS.b);
  float apexKeep=clamp((apexChroma-28.0/255.0)/(48.0/255.0),0.0,1.0);
  apexOut=mix(apexOut,apexS,apexKeep);
 }
 diffuseColor.rgb=apexSrgbToLin(apexOut);
}`;
	function ensureTintShader(mat) {
		if (mat.userData.apexTint) return mat.userData.apexTint;
		const u = {
			apexTintOn: { value: 0 },
			apexTintLogo: { value: 0 },
			apexTintFloor: { value: .42 },
			apexTint: { value: new Vector3(1, 1, 1) }
		};
		mat.userData.apexTint = u;
		const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey;
		mat.onBeforeCompile = function(shader, renderer) {
			prev?.call(this, shader, renderer);
			Object.assign(shader.uniforms, u);
			if (!shader.fragmentShader.includes("apexTintOn")) shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\n" + TINT_PARS).replace("#include <map_fragment>", TINT_APPLY);
		};
		mat.customProgramCacheKey = function() {
			return (prevKey ? prevKey.call(this) : "") + "|apexTint";
		};
		mat.needsUpdate = true;
		return u;
	}
	let tintParts = null, tintPartsCar = null;
	function invalidateTintParts() {
		tintParts = null;
		tintPartsCar = null;
	}
	function tintEntries(cat) {
		if (!tintParts || tintPartsCar !== car) {
			tintParts = /* @__PURE__ */ new Map();
			tintPartsCar = car;
			car.traverse((o) => {
				if (!o.isMesh || !o.material) return;
				const c = classifyPart(o);
				if (!tintParts.has(c)) tintParts.set(c, []);
				tintParts.get(c).push(o);
			});
		}
		return tintParts.get(cat) || [];
	}
	function applyTint(cat, value) {
		if (!car) return;
		if (cat === "alloys") tintCustomAlloys(car, value);
		const col = new Color(value);
		const glassOp = cat === "glass" ? parseFloat(root.querySelector("[data-glass-opacity]")?.value || .78) : 0;
		const hex = /^#[0-9a-f]{6}$/i.test(value) ? value : "#" + col.getHexString();
		for (const o of tintEntries(cat)) {
			const mats = Array.isArray(o.material) ? o.material : [o.material];
			for (const mat of mats) {
				if (!mat || !mat.color) continue;
				const orig = o.userData.paint;
				if (orig) {
					if (mat.normalMap !== orig.normalMap) {
						mat.normalMap = orig.normalMap;
						mat.needsUpdate = true;
					}
					if (mat.map !== orig.map) {
						mat.map = orig.map;
						mat.needsUpdate = true;
					}
				}
				const u = mat.userData.apexTint;
				if (cat === "glass") {
					if (u) u.apexTintOn.value = 0;
					mat.color.copy(col);
					mat.transparent = true;
					mat.opacity = Math.max(glassOp, .62);
					mat.depthWrite = false;
				} else if (hex.toLowerCase() === "#ffffff" && orig) {
					if (u) u.apexTintOn.value = 0;
					mat.color.copy(orig.color);
				} else if (orig?.map) {
					const tu = ensureTintShader(mat);
					tu.apexTintOn.value = 1;
					tu.apexTintLogo.value = cat === "alloys" ? 1 : 0;
					tu.apexTintFloor.value = cat === "alloys" ? .12 : .42;
					tu.apexTint.value.set(parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255);
					mat.color.set(0xffffff);
				} else {
					if (u) u.apexTintOn.value = 0;
					mat.color.copy(col);
				}
			}
		}
	}
	const pendingTints = /* @__PURE__ */ new Map();
	let tintRaf = 0, tintSaveTimer = 0, tintDirty = false;
	function flushLiveTints() {
		tintRaf = 0;
		if (dead || !pendingTints.size) {
			pendingTints.clear();
			return;
		}
		if (car) for (const [cat, value] of pendingTints) applyTint(cat, value);
		pendingTints.clear();
		draw();
	}
	function scheduleLiveTint(cat, value) {
		pendingTints.set(cat, value);
		if (!tintRaf) tintRaf = requestAnimationFrame(flushLiveTints);
	}
	function commitTintSave() {
		clearTimeout(tintSaveTimer);
		tintSaveTimer = 0;
		if (tintRaf) {
			cancelAnimationFrame(tintRaf);
			flushLiveTints();
		}
		if (!tintDirty) return;
		tintDirty = false;
		saveCustom();
	}
	function scheduleTintSave() {
		tintDirty = true;
		clearTimeout(tintSaveTimer);
		tintSaveTimer = setTimeout(commitTintSave, 450);
	}
	for (const tint of root.querySelectorAll("[data-tint]")) {
		tint.oninput = () => {
			if (!car) return;
			scheduleLiveTint(tint.dataset.tint, tint.value);
			scheduleTintSave();
		};
		tint.onchange = () => {
			if (!car) return;
			if (tintDirty || pendingTints.size) pendingTints.set(tint.dataset.tint, tint.value);
			commitTintSave();
		};
	}
	root.querySelector("[data-glass-opacity]")?.addEventListener("change", () => {
		const glass = root.querySelector("[data-tint=glass]");
		if (glass && car) {
			if (tintDirty || pendingTints.size) pendingTints.set("glass", glass.value);
			commitTintSave();
		}
	});
	root.querySelector("[data-glass-opacity]")?.addEventListener("input", () => {
		const glass = root.querySelector("[data-tint=glass]");
		if (glass) glass.dispatchEvent(new Event("input"));
	});
	document.createElement("canvas").getContext("2d");
	const lastUrls = /* @__PURE__ */ new Map();
	async function bakeAndApply() {
		if (!car) return message("Load a car first", true);
		message("Baking…");
		const jobs = [];
		const plateTex = await makePlateTexture();
		const plate = plateTex.userData.spec || await plateSpec();
		const diffuse = canvasRGBA(plateTex.image);
		const plateUrl = ddsDataUrl(diffuse.data, diffuse.width, diffuse.height);
		const nmPix = canvasRGBA(plateNormalCanvas(plateTex.image));
		const nmUrl = ddsDataUrl(nmPix.data, nmPix.width, nmPix.height);
		plateTex.dispose?.();
		jobs.push(writeToSkin(plate.diffuse, plateUrl).then((ok) => {
			if (ok) lastUrls.set(plate.diffuse, plateUrl);
			return ok;
		}));
		jobs.push(writeToSkin(plate.normals, nmUrl).then((ok) => {
			if (ok) lastUrls.set(plate.normals, nmUrl);
			return ok;
		}));
		if (placed.length) try {
			const kn5Bytes = await exportDecalsKn5(placed, car);
			if (kn5Bytes && kn5Bytes.length) {
				let bin = "";
				for (let i = 0; i < kn5Bytes.length; i++) bin += String.fromCharCode(kn5Bytes[i]);
				jobs.push(writeToSkin("apex_decals.kn5", "data:application/octet-stream;base64," + btoa(bin)));
			}
		} catch (e) {
			console.warn("decal kn5 export failed", e);
		}
		const results = await Promise.all(jobs);
		const spec = customSpec();
		const uid = window.__apexShowroomUid || chosen?.name || "";
		const path = window.__apexCarPath || "";
		const skin = window.__apexCarSkin || "";
		let painted = {
			ok: false,
			wrote: []
		};
		try {
			painted = await window.apex?.career?.applyCustomSkin?.(uid, !!window.__apexShowroomInstalled, spec, path, skin) || painted;
		} catch {}
		const wrote = results.filter(Boolean).length + (painted.wrote?.length || 0);
		message(wrote ? `Applied ${wrote} texture(s) to the AC skin. Launch the career car to spawn these colours.` : "Write failed — check car is linked and AC folder is writable", !wrote);
		await capturePreview();
		saveCustom();
	}
	root.querySelector("[data-cmd=apply-bake]")?.addEventListener("click", bakeAndApply);
	root.querySelector("[data-cmd=save-skin]")?.addEventListener("click", async () => {
		const name = (root.querySelector("[data-skin-name]")?.value || "").trim();
		if (!name) return message("Enter a skin name first", true);
		const uid = window.__apexShowroomUid || chosen?.name || "";
		const path = window.__apexCarPath || "";
		const skin = window.__apexCarSkin || "";
		if (!await window.apex?.career?.createSkin?.(uid, !!window.__apexShowroomInstalled, name, path, skin)) return message("Could not create that skin folder. Pick a new name.", true);
		window.__apexCarSkin = name;
		const sel = root.querySelector("select[aria-label=Skin]");
		if (sel) {
			if (![...sel.options].some((o) => o.value === name)) sel.appendChild(new Option(name.replaceAll("_", " ") + " (Exterior)", name));
			sel.value = name;
			sel.hidden = false;
		}
		await bakeAndApply();
		message("Saved skin \"" + name + "\" into the AC skins folder");
	});
	root.querySelector("[data-cmd=reset-colours]")?.addEventListener("click", async () => {
		if (!car) return;
		const uid = window.__apexShowroomUid || chosen?.name || "";
		const path = window.__apexCarPath || "";
		const skin = window.__apexCarSkin || "";
		try {
			await window.apex?.career?.restoreSkin?.(uid, !!window.__apexShowroomInstalled, path, skin);
		} catch {}
		car.traverse((o) => {
			if (!o.isMesh || !o.material) return;
			const orig = o.userData.paint;
			if (orig) {
				o.material.color.copy(orig.color);
				o.material.map = orig.map;
				o.material.normalMap = orig.normalMap;
				o.material.opacity = orig.opacity;
				o.material.transparent = orig.transparent;
				o.material.depthWrite = orig.depthWrite;
			} else o.material.color.set(0xffffff);
			o.material.needsUpdate = true;
		});
		clearCustomAlloys(car);
		selectedAlloy = "stock";
		committedAlloy = "stock";
		partOffer = null;
		decalHold = null;
		hidePartOffer();
		setAlloyButtons("stock");
		invalidateTintParts();
		for (const t of root.querySelectorAll("[data-tint]")) t.value = t.dataset.tint === "glass" ? "#1a2228" : "#ffffff";
		const op = root.querySelector("[data-glass-opacity]");
		if (op) op.value = "0.78";
		const text = root.querySelector("[data-plate=text]");
		if (text) text.value = "APEX";
		const style = root.querySelector("[data-plate=style]");
		if (style) style.value = "eu";
		const bg = root.querySelector("[data-plate=bg]");
		if (bg) bg.value = "#ffffff";
		const fg = root.querySelector("[data-plate=fg]");
		if (fg) fg.value = "#000000";
		try {
			localStorage.removeItem(customKey());
			for (const key of previewKeys()) localStorage.removeItem("apex-preview-" + key);
		} catch {}
		window.dispatchEvent(new CustomEvent("apex:skin-updated", { detail: {
			path,
			skin,
			preview: null,
			wrote: true
		} }));
		draw();
		message("Colours and original skin restored");
	});
	async function capture() {
		if (capturing || loading || dead) return;
		await env.ready;
		if (dead || capturing || loading) return;
		capturing = true;
		const size = renderer.getSize(new Vector2()), ratio = renderer.getPixelRatio(), fov = camera.fov, aspect = camera.aspect;
		try {
			renderer.setPixelRatio(1);
			renderer.setSize(3840, 2160, false);
			camera.aspect = 16 / 9;
			camera.fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(1.24, Math.max(.68, aspect / camera.aspect))) * 180 / Math.PI;
			camera.updateProjectionMatrix();
			renderer.render(scene, camera);
			const png = await new Promise((r) => renderer.domElement.toBlob(r, "image/png"));
			if (!png) throw new Error("No PNG returned");
			if (dead) return;
			const url = URL.createObjectURL(png), a = document.createElement("a");
			a.download = "APEX-" + (chosen?.name.replace(/\.kn5$/i, "") || "Trackside") + "-4K.png";
			a.href = url;
			a.click();
			setTimeout(() => URL.revokeObjectURL(url), 3e4);
			message("3840 × 2160 PNG ready");
		} catch {
			message("4K export unavailable on this graphics device.", true);
		} finally {
			if (!dead) {
				renderer.setPixelRatio(ratio);
				renderer.setSize(size.x, size.y, false);
				camera.aspect = aspect;
				camera.fov = fov;
				camera.updateProjectionMatrix();
				capturing = false;
				draw();
			}
		}
	}
	const decalKey = () => "apex-decals-" + (window.__apexShowroomUid || chosen?.name || "car");
	function hideDecalPop() {
		if (decalPop) decalPop.hidden = true;
	}
	function updateDecalPopPos() {
		if (!decalPop || decalPop.hidden || !activeDecalSnap || !snapGroup) return;
		const marker = snapGroup.children.find((c) => c.userData?.snap?.id === activeDecalSnap);
		if (!marker) {
			hideDecalPop();
			return;
		}
		const v = marker.position.clone().project(camera);
		if (v.z > 1) {
			decalPop.style.opacity = "0";
			return;
		}
		decalPop.style.opacity = "1";
		const w = root.clientWidth || renderer.domElement.clientWidth, h = root.clientHeight || renderer.domElement.clientHeight;
		const x = Math.max(125, Math.min(w - 125, (v.x * .5 + .5) * w));
		const y = Math.max(105, Math.min(h - 24, (-v.y * .5 + .5) * h - 14));
		decalPop.style.left = x + "px";
		decalPop.style.top = y + "px";
	}
	function styleSnaps() {
		if (!snapGroup) return;
		for (const m of snapGroup.children) {
			const sid = m.userData?.snap?.id;
			const has = placed.some((p) => p.snap === sid);
			const act = sid === activeDecalSnap && has;
			m.material.color.setHex(act ? 0xff4d2a : has ? 0xff7a2f : 0xffb020);
			const sc = act ? 1.35 : has ? 1.12 : 1;
			m.scale.set(sc, sc, sc);
		}
	}
	function clearSnaps() {
		hideDecalPop();
		if (snapGroup) {
			scene.remove(snapGroup);
			disposeTree(snapGroup);
			snapGroup = null;
		}
	}
	function showSnaps() {
		clearSnaps();
		if (!car) return;
		snapGroup = new Group();
		snapGroup.name = "apex-snaps";
		for (const p of snapPointsFor(car)) {
			const m = new Mesh(new SphereGeometry(.045, 12, 12), new MeshBasicMaterial({ color: 0xffb020 }));
			m.position.copy(p.position);
			m.userData.snap = p;
			snapGroup.add(m);
		}
		scene.add(snapGroup);
		styleSnaps();
		draw();
	}
	function currentSetup() {
		const val = (k, d) => {
			const el = root.querySelector("[data-setup=\"" + k + "\"]");
			return el ? el.value : d;
		};
		return {
			compound: val("compound", "SM"),
			ride: Number(val("ride", 50)),
			camber: Number(val("camber", -1.8)),
			wingFront: Number(val("wingFront", 1)),
			wingRear: Number(val("wingRear", 3))
		};
	}
	let savedSetupRecord = null, tyreTouched = false, compoundPresetHtml = null;
	function fillSetup(setup) {
		savedSetupRecord = setup || null;
		tyreTouched = false;
		if (!setup) return;
		for (const [k, v] of Object.entries({
			compound: setup.compound,
			ride: setup.rideLF ?? setup.ride,
			camber: setup.camberLF ?? setup.camber,
			wingFront: setup.wingFront,
			wingRear: setup.wingRear
		})) {
			const el = root.querySelector("[data-setup=\"" + k + "\"]");
			if (el && v != null) el.value = v;
		}
	}
	const SETUP_UNREADABLE = "This car's setup data couldn't be read.";
	const SETUP_NOT_ADJUSTABLE = "Not adjustable on this car";
	const PRESET_IDS = [
		"ST",
		"SM",
		"M",
		"H",
		"WET"
	];
	function selectedExactTyre() {
		const sel = setupEl("compound");
		const o = sel && sel.selectedOptions ? sel.selectedOptions[0] : null;
		if (!o || !String(o.value).startsWith("c:")) return null;
		const index = Number(o.dataset.index);
		if (!Number.isFinite(index)) return null;
		return {
			index,
			name: o.dataset.name || o.textContent || ""
		};
	}
	const savedFromUi = (s) => {
		const out = {
			compound: s.compound,
			rideLF: s.ride,
			rideRF: s.ride,
			rideLR: s.ride,
			rideRR: s.ride,
			camberLF: s.camber,
			camberRF: s.camber,
			camberLR: s.camber,
			camberRR: s.camber,
			wingFront: s.wingFront,
			wingRear: s.wingRear
		};
		const ex = selectedExactTyre();
		if (ex) {
			out.compoundIndex = ex.index;
			if (ex.name) out.compoundName = ex.name;
			if (!PRESET_IDS.includes(out.compound)) out.compound = PRESET_IDS.includes(savedSetupRecord?.compound) ? savedSetupRecord.compound : "SM";
		} else if (!PRESET_IDS.includes(out.compound)) out.compound = "SM";
		return out;
	};
	function settingOfText(written, axis) {
		if (written == null || !axis || axis.min == null || axis.max == null) return null;
		const step = axis.step > 0 ? axis.step : 1;
		const total = Math.max(1, Math.round((axis.max - axis.min) / step) + 1);
		return "setting " + Math.min(total, Math.max(1, Math.round((written - axis.min) / step) + 1)) + " of " + total;
	}
	const setupEl = (k) => root.querySelector("[data-setup=\"" + k + "\"]");
	const fmtSetupNum = (n) => String(Number(Number(n).toFixed(2)));
	const fmtCamberDeg = (n) => (n > 0 ? "+" : "") + Number(n).toFixed(1) + "°";
	const unitText = (u) => u === "clicks" ? "" : u ? " " + u : "";
	function resetSetupControls() {
		for (const [k, min, max, step] of [
			[
				"ride",
				20,
				120,
				1
			],
			[
				"camber",
				-5,
				1,
				.1
			],
			[
				"wingFront",
				0,
				20,
				1
			],
			[
				"wingRear",
				0,
				20,
				1
			]
		]) {
			const el = setupEl(k);
			if (!el) continue;
			el.min = String(min);
			el.max = String(max);
			el.step = String(step);
			el.disabled = false;
		}
		const sel = setupEl("compound");
		if (sel) {
			if (compoundPresetHtml == null) compoundPresetHtml = sel.innerHTML;
			if (sel.dataset.exact === "1") {
				sel.innerHTML = compoundPresetHtml;
				delete sel.dataset.exact;
			}
			sel.disabled = false;
			for (const o of sel.options) {
				o.hidden = false;
				o.disabled = false;
				if (o.dataset.label) o.textContent = o.dataset.label;
			}
		}
		const tn = root.querySelector("[data-setup-tyre-name]");
		if (tn) {
			tn.hidden = true;
			tn.textContent = "";
		}
	}
	function applyTyreChoices(d) {
		const sel = setupEl("compound");
		if (!sel) return;
		const tyres = d.tyres || [];
		const nameEl = root.querySelector("[data-setup-tyre-name]");
		if (!tyres.length) {
			sel.disabled = true;
			if (nameEl) {
				nameEl.hidden = false;
				nameEl.textContent = "This car's tyre list couldn't be read.";
			}
			return;
		}
		sel.disabled = false;
		const label = (t) => t.name || t.shortName || "Compound " + t.index;
		const byIndex = (i) => tyres.find((t) => t.index === i);
		if (compoundPresetHtml == null) compoundPresetHtml = sel.innerHTML;
		const current = selectedExactTyre();
		const presetBefore = sel.dataset.exact === "1" ? null : sel.value;
		const key = tyres.map((t) => t.index + "=" + label(t)).join("|");
		if (sel.dataset.exact !== "1" || sel.dataset.key !== key) {
			sel.innerHTML = "";
			for (const t of tyres) {
				const o = document.createElement("option");
				o.value = "c:" + t.index;
				o.dataset.index = String(t.index);
				o.dataset.name = t.name || t.shortName || "";
				o.textContent = label(t);
				sel.appendChild(o);
			}
			sel.dataset.exact = "1";
			sel.dataset.key = key;
		}
		let want = null;
		if (tyreTouched && current && byIndex(current.index)) want = current.index;
		if (want == null && !tyreTouched && savedSetupRecord) {
			const si = savedSetupRecord.compoundIndex, sn = typeof savedSetupRecord.compoundName === "string" ? savedSetupRecord.compoundName.trim().toLowerCase() : "";
			const hasIdx = si != null && si !== "" && Number.isFinite(Number(si));
			if (sn) {
				const byName = tyres.find((t) => String(t.name || "").trim().toLowerCase() === sn);
				if (byName) want = byName.index;
			}
			if (want == null && hasIdx && byIndex(Math.round(Number(si)))) want = Math.round(Number(si));
		}
		if (want == null && current && byIndex(current.index)) want = current.index;
		if (want == null && presetBefore && d.compoundMap && d.compoundMap[presetBefore] != null && byIndex(d.compoundMap[presetBefore])) want = d.compoundMap[presetBefore];
		if (want == null) want = d.applied.tyreIndex;
		if (!byIndex(want)) want = tyres[0].index;
		sel.value = "c:" + want;
		const chosen = byIndex(want);
		if (nameEl) {
			nameEl.hidden = false;
			nameEl.textContent = "Used in game: " + (chosen ? label(chosen) : d.applied.tyreName || "");
		}
	}
	function applySetupLimits(d) {
		const front = d.camberFront, rear = d.camberRear;
		const cam = setupEl("camber");
		if (cam) {
			const axes = [front, rear].filter((a) => a.available);
			if (axes.length) {
				cam.min = String(Math.min(...axes.map((a) => a.min)));
				cam.max = String(Math.max(...axes.map((a) => a.max)));
				const steps = axes.map((a) => a.step).filter((x) => x > 0);
				cam.step = String(steps.length ? Math.min(...steps) : .1);
				cam.disabled = false;
			} else cam.disabled = true;
		}
		for (const [k, axis] of [
			["ride", d.rideHeight],
			["wingFront", d.frontWing],
			["wingRear", d.rearWing]
		]) {
			const el = setupEl(k);
			if (el) el.disabled = !axis.available;
		}
		applyTyreChoices(d);
	}
	async function loadSetupProfile() {
		const seq = ++setupProfileSeq;
		if (!car) {
			setupProfile = null;
			setupProfileState = "none";
			resetSetupControls();
			updateSetupImpactUI();
			return;
		}
		const path = window.__apexCarPath || "";
		setupProfile = null;
		setupProfileState = "loading";
		updateSetupImpactUI();
		let profile = null;
		try {
			if (path && window.apex?.career?.showroomSetupProfile) profile = await window.apex.career.showroomSetupProfile(path);
		} catch {
			profile = null;
		}
		if (seq !== setupProfileSeq || dead) return;
		if ((window.__apexCarPath || "") !== path) return;
		setupProfile = profile && typeof profile === "object" ? profile : null;
		setupProfileState = setupProfile ? "ready" : "missing";
		resetSetupControls();
		if (setupProfile) try {
			applySetupLimits(describeCarSetup(setupProfile, savedFromUi(currentSetup())));
		} catch (e) {
			console.warn("setup profile unreadable", e);
			setupProfile = null;
			setupProfileState = "missing";
			resetSetupControls();
		}
		previewSetup();
	}
	function updateSetupImpactUI() {
		const s = currentSetup();
		const raw = savedFromUi(s);
		const setTxt = (q, v) => {
			const el = root.querySelector(q);
			if (el) el.textContent = v;
		};
		const status = root.querySelector("[data-setup-status]");
		const setStatus = (t) => {
			if (status) {
				status.hidden = !t;
				status.textContent = t || "";
			}
		};
		const bars = (imp) => {
			setTxt("[data-handling=balance]", imp ? imp.balance : "—");
			setTxt("[data-handling=summary]", imp ? imp.summary : SETUP_UNREADABLE);
			for (const k of [
				"corneringGrip",
				"straightSpeed",
				"stability",
				"kerbCompliance"
			]) {
				const bar = root.querySelector("[data-handling-bar=" + k + "]");
				if (bar) bar.style.width = (imp ? imp[k] : 0) + "%";
				setTxt("[data-handling-num=" + k + "]", imp ? String(imp[k]) : "—");
			}
		};
		if (setupProfileState === "none" && !car) {
			setStatus("");
			const imp = computeHandlingImpact(raw);
			setTxt("[data-setup-val=ride]", imp.rideLabel);
			setTxt("[data-setup-note=ride]", imp.rideNote);
			setTxt("[data-setup-val=camber]", imp.camberLabel);
			setTxt("[data-setup-note=camber]", imp.camberNote);
			setTxt("[data-setup-val=wingFront]", imp.wingFrontLabel);
			setTxt("[data-setup-val=wingRear]", imp.wingRearLabel);
			setTxt("[data-setup-note=aero]", imp.aeroNote);
			bars(imp);
			return;
		}
		if (setupProfileState !== "ready" || !setupProfile) {
			const msg = setupProfileState === "loading" ? "Reading this car's setup data…" : SETUP_UNREADABLE;
			setStatus(msg);
			for (const k of [
				"ride",
				"camber",
				"wingFront",
				"wingRear"
			]) setTxt("[data-setup-val=" + k + "]", setupProfileState === "loading" ? "…" : "Unavailable");
			setTxt("[data-setup-note=ride]", msg);
			setTxt("[data-setup-note=camber]", msg);
			setTxt("[data-setup-note=aero]", msg);
			for (const k of [
				"ride",
				"camber",
				"wingFront",
				"wingRear"
			]) {
				const el = setupEl(k);
				if (el) el.disabled = true;
			}
			const sel = setupEl("compound");
			if (sel) sel.disabled = true;
			bars(null);
			return;
		}
		setStatus("");
		const d = describeCarSetup(setupProfile, raw);
		applyTyreChoices(d);
		const imp = computeHandlingImpact(raw, d);
		const a = d.applied;
		if (d.rideHeight.available) {
			const vals = [
				a.rideLF,
				a.rideRF,
				a.rideLR,
				a.rideRR
			].filter((v) => v != null);
			const settings = [...new Set(vals.map((v) => settingOfText(v, d.rideHeight)).filter(Boolean))];
			const uniq = [...new Set(vals.map(fmtSetupNum))];
			setTxt("[data-setup-val=ride]", settings.length ? settings.join(" / ") : "—");
			setTxt("[data-setup-note=ride]", imp.rideNote + (uniq.length ? " · " + uniq.join(" / ") + unitText(d.rideHeight.unit) : "") + " · range " + fmtSetupNum(d.rideHeight.min) + "–" + fmtSetupNum(d.rideHeight.max) + unitText(d.rideHeight.unit) + " as written to the car");
		} else {
			setTxt("[data-setup-val=ride]", SETUP_NOT_ADJUSTABLE);
			setTxt("[data-setup-note=ride]", SETUP_NOT_ADJUSTABLE + " · the showroom view stays at stock ride height");
		}
		const camF = d.camberFront.available, camR = d.camberRear.available;
		if (camF || camR) {
			let txt;
			if (camF && camR && a.camberFrontDeg != null && a.camberRearDeg != null && a.camberFrontDeg !== a.camberRearDeg) txt = "F " + fmtCamberDeg(a.camberFrontDeg) + " · R " + fmtCamberDeg(a.camberRearDeg);
			else txt = fmtCamberDeg(camF ? a.camberFrontDeg ?? s.camber : a.camberRearDeg ?? s.camber);
			setTxt("[data-setup-val=camber]", txt);
			const lim = camF ? d.camberFront : d.camberRear;
			const req = Number(s.camber);
			setTxt("[data-setup-note=camber]", (camF && a.camberFrontDeg != null && Math.abs(a.camberFrontDeg - req) > .049 || camR && a.camberRearDeg != null && Math.abs(a.camberRearDeg - req) > .049 ? "Requested " + fmtCamberDeg(req) + " is outside this car's range, so " : "") + imp.camberNote + " · car range " + fmtCamberDeg(lim.min) + " to " + fmtCamberDeg(lim.max));
		} else {
			setTxt("[data-setup-val=camber]", SETUP_NOT_ADJUSTABLE);
			setTxt("[data-setup-note=camber]", SETUP_NOT_ADJUSTABLE);
		}
		for (const [k, axis, written] of [[
			"wingFront",
			d.frontWing,
			a.frontWing
		], [
			"wingRear",
			d.rearWing,
			a.rearWing
		]]) if (axis.available) setTxt("[data-setup-val=" + k + "]", written != null ? settingOfText(written, axis) || fmtSetupNum(written) + unitText(axis.unit) : "—");
		else setTxt("[data-setup-val=" + k + "]", SETUP_NOT_ADJUSTABLE);
		if (!d.frontWing.available && !d.rearWing.available) setTxt("[data-setup-note=aero]", SETUP_NOT_ADJUSTABLE);
		else if (!d.frontWing.available) setTxt("[data-setup-note=aero]", "Front wing: " + SETUP_NOT_ADJUSTABLE.toLowerCase() + ". " + imp.aeroNote);
		else if (!d.rearWing.available) setTxt("[data-setup-note=aero]", "Rear wing: " + SETUP_NOT_ADJUSTABLE.toLowerCase() + ". " + imp.aeroNote);
		else setTxt("[data-setup-note=aero]", imp.aeroNote);
		bars(imp);
	}
	function previewSetupVisual() {
		const s = currentSetup();
		if (setupProfileState === "ready" && setupProfile) {
			const d = describeCarSetup(setupProfile, savedFromUi(s));
			const applied = d.applied.camberFrontDeg ?? d.applied.camberRearDeg;
			return {
				...s,
				ride: d.rideHeight.available ? s.ride : 50,
				camber: (d.camberFront.available || d.camberRear.available) && applied != null ? applied : -1.8,
				wingFront: d.frontWing.available ? s.wingFront : 1,
				wingRear: d.rearWing.available ? s.wingRear : 3
			};
		}
		if (setupProfileState !== "none") return {
			...s,
			ride: 50,
			camber: -1.8,
			wingFront: 1,
			wingRear: 3
		};
		return s;
	}
	function previewSetup() {
		updateSetupImpactUI();
		if (!car) return;
		rememberSetupPose(car);
		applySetupPreview(car, previewSetupVisual());
		if (snapGroup) showSnaps();
		else draw();
	}
	let decalSyncTimer = null, suppressDecalSync = false;
	function uint8ToBase64(bytes) {
		let bin = "";
		const chunk = 32768;
		for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
		return btoa(bin);
	}
	async function syncDecalsToGameNow() {
		if (!car || !chosen) return;
		try {
			if (placed.length) {
				const kn5Bytes = await exportDecalsKn5(placed, car);
				if (kn5Bytes && kn5Bytes.length) await writeToSkin("apex_decals.kn5", "data:application/octet-stream;base64," + uint8ToBase64(kn5Bytes));
			}
			saveCustom();
			const uid = window.__apexShowroomUid || chosen?.name || "";
			const path = window.__apexCarPath || "";
			const skin = window.__apexCarSkin || "";
			await window.apex?.career?.applyCustomSkin?.(uid, !!window.__apexShowroomInstalled, customSpec(), path, skin);
		} catch (e) {
			console.warn("decal game sync failed", e);
		}
	}
	function scheduleDecalSync(delayMs = 0) {
		clearTimeout(decalSyncTimer);
		if (delayMs <= 0) {
			syncDecalsToGameNow();
			return;
		}
		decalSyncTimer = setTimeout(() => syncDecalsToGameNow(), delayMs);
	}
	function saveDecals(opts) {
		try {
			localStorage.setItem(decalKey(), JSON.stringify(decalRows()));
		} catch {}
		if (!suppressDecalSync && opts?.sync !== false) scheduleDecalSync(opts?.debounceMs || 0);
	}
	const sizeInput = root.querySelector("[data-decal-size]");
	const sizeOut = root.querySelector("[data-decal-size-val]");
	const popSizeInput = root.querySelector("[data-decal-pop-size]");
	const popSizeOut = root.querySelector("[data-decal-pop-size-val]");
	function syncDecalSizeUI(sc) {
		const pct = Math.round(clampDecalScale(sc) * 100);
		if (sizeInput) sizeInput.value = String(pct);
		if (sizeOut) sizeOut.textContent = pct + "%";
		if (popSizeInput) popSizeInput.value = String(pct);
		if (popSizeOut) popSizeOut.textContent = pct + "%";
	}
	function renderMountedDecals() {
		const box = root.querySelector("[data-decal-mounted]");
		if (!box) return;
		if (!placed.length) {
			box.innerHTML = "";
			box.hidden = true;
			return;
		}
		const pts = car ? snapPointsFor(car) : [];
		box.hidden = false;
		box.innerHTML = "<span class=\"apx-decal-mounted-title\">Mounted decals (" + placed.length + ")</span>" + placed.map((p) => {
			const def = DECALS.find((d) => d.id === p.id);
			const pt = pts.find((x) => x.id === p.snap);
			const pct = Math.round(clampDecalScale(p.scale || 1) * 100);
			const act = p.snap === activeDecalSnap ? " is-active" : "";
			const nm = def?.name || p.id, sn = pt?.name || p.snap;
			return "<div class=\"apx-decal-row" + act + "\" data-decal-row=\"" + p.snap + "\"><button type=\"button\" class=\"apx-decal-row-btn\" data-decal-select=\"" + p.snap + "\" title=\"Edit " + nm + " size\"><img src=\"" + (def?.src || "") + "\" alt=\"" + nm + "\"><span class=\"apx-decal-row-meta\"><strong>" + nm + "</strong><small>" + sn + "</small></span><span class=\"apx-decal-row-pct\">" + pct + "%</span></button><button type=\"button\" class=\"apx-decal-bin\" data-decal-remove=\"" + p.snap + "\" title=\"Remove " + nm + "\" aria-label=\"Remove " + nm + " from " + sn + "\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><polyline points=\"3 6 5 6 21 6\"/><path d=\"M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6\"/><path d=\"M10 11v6\"/><path d=\"M14 11v6\"/><path d=\"M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2\"/></svg></button></div>";
		}).join("");
	}
	function selectMountedDecal(snapId, { showPopover = true } = {}) {
		const item = placed.find((p) => p.snap === snapId);
		if (!item) {
			activeDecalSnap = null;
			hideDecalPop();
			styleSnaps();
			renderMountedDecals();
			return;
		}
		activeDecalSnap = item.snap;
		decalScale = clampDecalScale(item.scale || 1);
		syncDecalSizeUI(decalScale);
		styleSnaps();
		renderMountedDecals();
		if (showPopover && decalPop) {
			const def = DECALS.find((d) => d.id === item.id);
			const pt = car ? snapPointsFor(car).find((x) => x.id === item.snap) : null;
			const nmEl = decalPop.querySelector("[data-decal-pop-name]");
			const slEl = decalPop.querySelector("[data-decal-pop-slot]");
			const rmEl = decalPop.querySelector("[data-decal-remove]");
			if (nmEl) nmEl.textContent = def?.name || item.id;
			if (slEl) slEl.textContent = pt?.name || item.snap;
			if (rmEl) {
				rmEl.dataset.decalRemove = item.snap;
				rmEl.title = "Remove " + (def?.name || "decal");
				rmEl.setAttribute("aria-label", "Remove " + (def?.name || "decal") + " from " + (pt?.name || item.snap));
			}
			decalPop.hidden = false;
			updateDecalPopPos();
		}
		draw();
	}
	function removeDecal(snapId, { save = true, silent = false } = {}) {
		if (save && partOffer?.kind === "decal" && decalHold?.previewSnap === snapId) {
			void revertOffer();
			return true;
		}
		const victim = placed.find((p) => p.snap === snapId);
		if (!victim) return false;
		const def = DECALS.find((d) => d.id === victim.id);
		if (car && victim.mesh) {
			car.remove(victim.mesh);
			disposeTree(victim.mesh);
		}
		placed = placed.filter((p) => p.snap !== snapId);
		if (activeDecalSnap === snapId) {
			activeDecalSnap = null;
			hideDecalPop();
		}
		if (save) saveDecals();
		styleSnaps();
		renderMountedDecals();
		draw();
		if (!silent) message("Removed " + (def?.name || "decal"));
		return true;
	}
	function applyDecalScale(nextScale) {
		decalScale = clampDecalScale(nextScale);
		syncDecalSizeUI(decalScale);
		const target = placed.find((p) => p.snap === activeDecalSnap) || placed[placed.length - 1];
		if (target) {
			target.scale = decalScale;
			resizeDecal(target.mesh, decalScale);
			saveDecals({ debounceMs: 240 });
			renderMountedDecals();
			draw();
		}
	}
	function addDecal(id, snapId, scale = decalScale, { save = true } = {}) {
		if (!car) return false;
		const def = DECALS.find((d) => d.id === id), point = snapPointsFor(car).find((p) => p.id === snapId);
		if (!def || !point) return false;
		const sc = clampDecalScale(scale);
		for (const old of placed.filter((p) => p.snap === snapId)) {
			car.remove(old.mesh);
			disposeTree(old.mesh);
		}
		const mesh = makeDecalMesh(def.src, point.width || .42, {
			point,
			car,
			scale: sc,
			onReady: draw
		});
		orientDecal(mesh, point, car);
		car.add(mesh);
		placed = placed.filter((p) => p.snap !== snapId);
		placed.push({
			id,
			snap: snapId,
			scale: sc,
			mesh
		});
		activeDecalSnap = snapId;
		syncDecalSizeUI(sc);
		if (save) saveDecals();
		styleSnaps();
		renderMountedDecals();
		draw();
		return true;
	}
	function restoreDecals() {
		placed = [];
		activeDecalSnap = null;
		hideDecalPop();
		if (!car) {
			renderMountedDecals();
			return;
		}
		let saved = [];
		try {
			saved = JSON.parse(localStorage.getItem(decalKey()) || "[]");
		} catch {}
		if (!saved.length) try {
			const c = JSON.parse(localStorage.getItem(customKey()) || "{}");
			if (Array.isArray(c.decals)) saved = c.decals;
		} catch {}
		suppressDecalSync = true;
		try {
			for (const row of saved) {
				if (!row?.id || !ownsDecal(row.id)) continue;
				addDecal(row.id, row.snap, row.scale, { save: false });
			}
		} finally {
			suppressDecalSync = false;
		}
		activeDecalSnap = null;
		styleSnaps();
		renderMountedDecals();
	}
	function syncCustomise() {
		fillSetup(options.setup);
		previewSetup();
		restoreDecals();
		loadSetupProfile();
	}
	for (const tab of root.querySelectorAll("[data-customise]")) tab.addEventListener("click", () => activateSidebarTab(tab.dataset.customise));
	for (const el of root.querySelectorAll("[data-setup]")) el.addEventListener("input", () => {
		if (el.dataset.setup === "compound") tyreTouched = true;
		previewSetup();
	});
	root.querySelector("[data-setup-save]")?.addEventListener("click", () => {
		const out = savedFromUi(currentSetup());
		if (savedSetupRecord) {
			for (const [k, v] of Object.entries(savedSetupRecord)) if (!(k in out) && k !== "compoundIndex" && k !== "compoundName" && v != null) out[k] = v;
		}
		options.saveSetup?.(out);
		if (options.saveSetup) {
			savedSetupRecord = {
				...savedSetupRecord || {},
				...out
			};
			if (out.compoundIndex == null) {
				delete savedSetupRecord.compoundIndex;
				delete savedSetupRecord.compoundName;
			}
			tyreTouched = false;
		}
		message(options.saveSetup ? "Setup saved for the next launch" : "Setup preview only — open a career car to save it");
	});
	listen(root, "click", (e) => {
		const t = e.target.closest("button");
		if (!t || !root.contains(t)) return;
		if (t.hasAttribute("data-part-buy")) {
			void acceptOffer();
			return;
		}
		if (t.hasAttribute("data-part-cancel")) {
			void revertOffer();
			return;
		}
		if (t.dataset.alloy) {
			void previewAlloy(t.dataset.alloy);
			return;
		}
		if (t.dataset.alloyBrand) {
			showAlloyBrand(t.dataset.alloyBrand);
			return;
		}
		if (t.hasAttribute("data-alloy-back")) {
			showAlloyBrand(null);
			return;
		}
		if (t.dataset.decalRemove) {
			removeDecal(t.dataset.decalRemove);
			return;
		}
		if (t.dataset.decalSelect) {
			selectMountedDecal(t.dataset.decalSelect, { showPopover: !!snapGroup });
			return;
		}
		if (t.hasAttribute("data-decal-pop-close")) {
			activeDecalSnap = null;
			hideDecalPop();
			styleSnaps();
			renderMountedDecals();
			draw();
		}
	});
	for (const b of root.querySelectorAll("[data-decal]")) b.addEventListener("click", () => {
		pickedDecal = pickedDecal === b.dataset.decal ? null : b.dataset.decal;
		for (const x of root.querySelectorAll("[data-decal]")) x.setAttribute("aria-pressed", String(x.dataset.decal === pickedDecal));
		showSnaps();
		message(pickedDecal ? "Click an orange marker to place " + (DECALS.find((d) => d.id === pickedDecal)?.name || "the decal") : "Click any mounted orange marker to resize or remove its decal");
	});
	sizeInput?.addEventListener("input", () => applyDecalScale(Number(sizeInput.value) / 100));
	popSizeInput?.addEventListener("input", () => applyDecalScale(Number(popSizeInput.value) / 100));
	root.querySelector("[data-decal-clear]")?.addEventListener("click", () => {
		if (partOffer?.kind === "decal") {
			partOffer = null;
			decalHold = null;
			hidePartOffer();
		}
		if (car) for (const p of placed) {
			car.remove(p.mesh);
			disposeTree(p.mesh);
		}
		placed = [];
		activeDecalSnap = null;
		hideDecalPop();
		saveDecals();
		styleSnaps();
		renderMountedDecals();
		draw();
		message("Decals cleared");
	});
	async function placeDecal(id, snapId, scale, slotName) {
		const def = DECALS.find((d) => d.id === id);
		if (!def || !car) return;
		if (partOffer?.kind === "alloy") await revertOffer(false);
		if (ownsDecal(id)) {
			if (partOffer?.kind === "decal") await revertOffer(false);
			decalHold = null;
			if (!addDecal(id, snapId, scale, { save: true })) return;
			selectMountedDecal(snapId, { showPopover: true });
			message("Decal snapped to " + (slotName || "the car"));
			return;
		}
		if (partOffer?.kind === "decal" && partOffer.id === id && decalHold?.previewSnap === snapId) return;
		if (partOffer?.kind === "decal") await revertOffer(false);
		const prev = placed.find((p) => p.snap === snapId);
		decalHold = {
			previewSnap: snapId,
			previewId: id,
			prev: prev && ownsDecal(prev.id) ? {
				id: prev.id,
				snap: prev.snap,
				scale: prev.scale || 1
			} : null
		};
		if (!addDecal(id, snapId, scale, { save: false })) {
			decalHold = null;
			return;
		}
		selectMountedDecal(snapId, { showPopover: true });
		showPartOffer({
			kind: "decal",
			id,
			price: decalPrice(id),
			name: def.name,
			label: decalPriceLabel(id)
		});
		message("Preview only — buy " + def.name + " or remove the preview.");
	}
	listen(renderer.domElement, "pointerdown", (e) => {
		if (!snapGroup || !car) return;
		const rect = renderer.domElement.getBoundingClientRect();
		const mouse = new Vector2((e.clientX - rect.left) / rect.width * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
		const ray = new Raycaster();
		ray.setFromCamera(mouse, camera);
		const hits = ray.intersectObjects(snapGroup.children, false);
		if (!hits.length) return;
		const snap = hits[0].object.userData.snap || nearestSnap(snapPointsFor(car), hits[0].point);
		const existing = placed.find((p) => p.snap === snap.id);
		if (existing && (!pickedDecal || pickedDecal === existing.id)) {
			selectMountedDecal(snap.id, { showPopover: true });
			message("Editing " + (DECALS.find((d) => d.id === existing.id)?.name || "Decal") + " on " + snap.name + " — drag slider to resize or click the bin to remove");
			return;
		}
		if (!pickedDecal) {
			message("Pick a decal from the list to mount on " + snap.name);
			return;
		}
		void placeDecal(pickedDecal, snap.id, decalScale, snap.name);
	});
	listen(root, "click", (e) => {
		const cmd = e.target.closest("button")?.dataset.cmd;
		if (!cmd) return;
		if (cmd === "library") collectionView.toggle();
		else if (cmd === "photo") collectionView.photo();
		else if (cmd === "shop") shop.toggle();
		else if (cmd === "buy") {
			if (options.purchase?.buy?.() === false) {
				message("Could not buy this car. Check credits, garage space, and that a career is open.", true);
				return;
			}
			const b = e.target.closest("button");
			if (b) {
				b.textContent = "Owned";
				b.disabled = true;
			}
		} else if (cmd === "prev" || cmd === "next") collectionView.move(cmd === "next" ? 1 : -1);
		else if (cmd in views) go(cmd);
		else if (cmd === "spin") spin(!controls.autoRotate);
		else if (cmd === "clean") hide();
		else if (cmd === "specs") activateSidebarTab("specs");
		else if (cmd === "colours") setSidebarOpen(!sidebarOpen);
		else if (cmd === "plate") activateSidebarTab("plate");
		else if (cmd === "open") $("[data-files]").click();
		else if (cmd === "folder") $("[data-dir]").click();
		else if (cmd === "shot") capture();
		else if (cmd === "exit") close?.();
	});
	listen(renderer.domElement, "dblclick", () => go("Hero"));
	listen(renderer.domElement, "webglcontextlost", (e) => {
		e.preventDefault();
		message("Graphics context lost. Reopen the showroom if it does not recover.", true);
	});
	listen(window, "keydown", (e) => {
		if (e.altKey || e.ctrlKey || e.metaKey || e.target === sel || e.target.tagName === "INPUT") return;
		if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
			e.preventDefault();
			e.stopPropagation();
			if (!e.repeat) collectionView.move(e.key === "ArrowRight" ? 1 : -1);
		} else if (e.key === "Escape") {
			if (partOffer) void revertOffer();
			else if (shop.visible) shop.close();
			else if (hidden) hide();
			else close?.();
		} else if (e.key.toLowerCase() === "h") hide();
		else if (e.key.toLowerCase() === "r") go("Hero");
	});
	refreshPartPrices();
	return () => {
		if (tintDirty) try {
			commitTintSave();
		} catch {}
		clearTimeout(tintSaveTimer);
		if (tintRaf) cancelAnimationFrame(tintRaf);
		dead = true;
		collectionView.stop();
		cancelAnimationFrame(queued);
		clearTimeout(msgTimer);
		ctl.abort();
		ro.disconnect();
		controls.dispose();
		env.dispose();
		release();
		renderer.dispose();
		root.remove();
	};
}

export { mountShowroom }
