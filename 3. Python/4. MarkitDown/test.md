표  1.  KRF  Ver  3  약어표

필드명

FID

Shape

NODE

RCH

CAT

INODE

ONODE

X

Y

ID

DIV

DID

SN

NUM

NM

FLAG

GEO

TRIB

TOTAL

CUM

RIV

DIR

PERI

LEN

AREA

내용

필드명

U

D

LU

RU

LD

RD

DI

BRU

BLL

S

E

C

R

O

DAM

BO

WGM

WTM

WAM

BASIN

MB

SB

Feature  ID

기하

KRF  Node

KRF  Reach

KRF  Catchment

유입  KRF  Node

유출  KRF  Node

X좌표

Y좌표

고유식별자

분할코드

분할고유식별자

순차코드

개수

명칭

분류

지형학적

차수

총

누적

하천

방향

둘레

길이

면적

내용

상류

하류

좌측상류

우측상류

좌측하류

우측하류

하류유입

바운더리우측상단

바운더리좌측하단

시작

종료

하천분기점

하천경계

독립

댐

보

일반수질측정지점

총량수질측정지점

자동수질측정지점

대권역

중권역

표준유역

표  2.  Node  Attribute  속성정보  내역

순번

내용

1

2

3

4

5

6

7

8

9

10

11

12

13

14

15

KRF  Node  ID

순차코드

분할코드

연결  Reach개수

최상류Node

최하류Node

하천분기점  분할

댐  분할지점

보  분할지점

일반  수질측점지점

총량  수질  측정지점

자동  수질  측정지점

유역  경계지점

하천경계지점

분할  식별  ID

필드명

NODE_ID

NODE_SN

NODE_DIV

RCH_NUM

S_FLAG

E_FLAG

C_FLAG

DAM_FLAG

BO_FLAG

WGM_FLAG

WTM_FLAG

WAM_FLAG

SB_FLAG

R_FLAG

FLAG_ID

표  3.  Line  Attribute  속성정보  내역

순번

내용

1

2

3

4

5

6

7

8

9

10

11

12

13

KRF  Reach  ID

순차코드

분할코드

하천차수

Reach  길이

하천연장  길이

누적  Reach  길이

독립  Reach  식별

마지막  Reach  식별

시작  Reach  식별

하류  연결  하천명

하류  연결  하천코드

집수구역  누적  면적

표  4.  Catchment  Attribute  속성정보  내역

순번

내용

1

2

3

4

5

6

KRF  집수구역  ID

순차코드

분할코드

면적

둘레

표  5.  Node  Relationship  속성정보  내역

순번

내용

1

2

3

4

5

6

7

8

9

10

11

12

13

KRF  Node  ID

일반  수질측정지점  ID

일반  수질측정지점명

총량  수질측정지점  ID

총량  수질측정지점명

자동  수질측정지점  ID

자동  수질측정지점명

댐  명

보  명

상류  좌측  유입  Reach  ID

상류  우측  유입  Reach  ID

하류  좌측  유출  Reach  ID

하류  우측  유출  Reach  ID

필드명

NODE_ID

WGM_ID

WGM_NM

WTM_ID

WTM_NM

WAM_ID

WAM_NM

DAM_NM

BO_NM

LU_RCH_ID

RU_RCH_ID

LD_RCH_ID

RD_RCH_ID

필드명

RCH_ID

RCH_SN

RCH_DIV

GEO_TRIB

RCH_LEN

TOTAL_LEN

CUM_LEN

O_FLAG

E_FLAG

S_FLAG

DC_RIV_NM

DC_RIV_ID

CUM_AREA

필드명

CAT_ID

CAT_SN

CAT_DIV

AREA

PERI

집수구역  타입

CAT_FLAG

표  6.  Line  Relationship  속성정보  내역

순번

내용

1

2

3

4

5

6

7

8

9

10

11

12

13

14

KRF  Reach  ID

유입  Node  ID

유출  Node  ID

상류  유입  방향

상류  좌측  유입  Reach  ID

상류  우측  유입  Reach  ID

하류  유입  방향

하류  유입  Reach  ID

하류  유출  방향

하류  좌측  유출  Reach  ID

하류  우측  유출  Reach  ID

집수구역  코드

하천코드

하천명

표  7.  Catchment  Relationship  속성정보  내역

순번

내용

1

2

3

4

5

6

7

KRF  집수구역  ID

대권역  ID

대권역  명

중권역  ID

중권역  명

표준유역  ID

표준유역  명

필드명

RCH_ID

INODE_ID

ONODE_ID

U_DIR

LU_RCH_ID

RU_RCH_ID

DI_DIR

DI_RCH_ID

D_DIR

LD_RCH_ID

RD_RCH_ID

CAT_ID

RIV_ID

RIV_NM

필드명

CAT_ID

BASIN_ID

BASIN_NM

MB_ID

MB_NM

SB_ID

SB_NM

