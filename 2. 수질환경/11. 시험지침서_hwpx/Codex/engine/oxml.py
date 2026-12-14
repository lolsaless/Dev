"""Small HWPX package and XML helpers shared by the builder and template tool."""
from io import BytesIO
import re
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

HP = "http://www.hancom.co.kr/hwpml/2011/paragraph"
HH = "http://www.hancom.co.kr/hwpml/2011/head"
HC = "http://www.hancom.co.kr/hwpml/2011/core"
XML_DECL = b'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'


def local(element):
    return element.tag.rsplit("}", 1)[-1]


def child(element, name):
    return element.find("{*}" + name)


def descendants(element, name):
    return element.iterfind(".//{*}" + name)


def xml(data):
    for _, (prefix, uri) in ET.iterparse(BytesIO(data), events=("start-ns",)):
        if not re.fullmatch(r"ns\d+", prefix):
            ET.register_namespace(prefix, uri)
    return ET.fromstring(data)


def encoded(root):
    return XML_DECL + ET.tostring(root, encoding="utf-8")


def read_package(path):
    with ZipFile(path) as archive:
        return {name: archive.read(name) for name in archive.namelist() if not name.endswith("/")}


def write_package(path, members):
    with ZipFile(path, "w", compression=ZIP_DEFLATED) as archive:
        archive.writestr("mimetype", members["mimetype"], compress_type=ZIP_STORED)
        for name, content in members.items():
            if name != "mimetype":
                archive.writestr(name, content)


def remove_layout_cache(tree):
    for parent in tree.iter():
        for item in parent.findall("{*}linesegarray"):
            parent.remove(item)
